import { inflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { crc32, encodeRgbPng, PNG_SIGNATURE } from './png'

function readChunks(png: Uint8Array) {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength)
  const chunks: { type: string; data: Uint8Array; crcOk: boolean }[] = []
  let o = 8
  while (o < png.length) {
    const len = view.getUint32(o)
    const type = String.fromCharCode(...png.slice(o + 4, o + 8))
    const data = png.slice(o + 8, o + 8 + len)
    const crc = view.getUint32(o + 8 + len)
    chunks.push({ type, data, crcOk: crc === crc32(png, o + 4, o + 8 + len) })
    o += 12 + len
  }
  return chunks
}

/** Reverses PNG filtering to get RGB pixels back. */
function unfilter(raw: Uint8Array, w: number, h: number) {
  const stride = w * 3
  const out = new Uint8Array(stride * h)
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]
    for (let i = 0; i < stride; i++) {
      const v = raw[y * (stride + 1) + 1 + i]
      const left = i >= 3 ? out[y * stride + i - 3] : 0
      const up = y > 0 ? out[(y - 1) * stride + i] : 0
      const ul = i >= 3 && y > 0 ? out[(y - 1) * stride + i - 3] : 0
      let pred = 0
      if (f === 1) pred = left
      else if (f === 2) pred = up
      else if (f === 3) pred = (left + up) >> 1
      else if (f === 4) {
        const p = left + up - ul
        const pa = Math.abs(p - left)
        const pb = Math.abs(p - up)
        const pc = Math.abs(p - ul)
        pred = pa <= pb && pa <= pc ? left : pb <= pc ? up : ul
      }
      out[y * stride + i] = (v + pred) & 0xff
    }
  }
  return out
}

describe('crc32', () => {
  it('matches the standard check value', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
  })
})

describe('encodeRgbPng', () => {
  const w = 7
  const h = 5
  const rgba = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    rgba[i * 4] = (i * 37) % 256
    rgba[i * 4 + 1] = (i * 91) % 256
    rgba[i * 4 + 2] = (i * 13) % 256
    rgba[i * 4 + 3] = 255
  }

  it('writes a valid PNG with RGB colour type (no alpha channel)', async () => {
    const png = await encodeRgbPng(rgba, w, h)
    expect([...png.slice(0, 8)]).toEqual([...PNG_SIGNATURE])
    const chunks = readChunks(png)
    expect(chunks.map((c) => c.type)).toEqual(['IHDR', 'IDAT', 'IEND'])
    expect(chunks.every((c) => c.crcOk)).toBe(true)
    const ihdr = new DataView(chunks[0].data.buffer)
    expect(ihdr.getUint32(0)).toBe(w)
    expect(ihdr.getUint32(4)).toBe(h)
    expect(chunks[0].data[8]).toBe(8) // bit depth
    expect(chunks[0].data[9]).toBe(2) // truecolour, no alpha
  })

  it('round-trips pixel data exactly', async () => {
    const png = await encodeRgbPng(rgba, w, h)
    const idat = readChunks(png).find((c) => c.type === 'IDAT')!
    const rgb = unfilter(new Uint8Array(inflateSync(idat.data)), w, h)
    for (let i = 0; i < w * h; i++) {
      expect([rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]]).toEqual([rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]])
    }
  })

  it('composites translucent pixels over white', async () => {
    const one = new Uint8ClampedArray([0, 0, 0, 0])
    const png = await encodeRgbPng(one, 1, 1)
    const idat = readChunks(png).find((c) => c.type === 'IDAT')!
    expect([...unfilter(new Uint8Array(inflateSync(idat.data)), 1, 1)]).toEqual([255, 255, 255])
  })

  it('rejects a buffer of the wrong length', async () => {
    await expect(encodeRgbPng(new Uint8ClampedArray(4), 2, 2)).rejects.toThrow()
  })
})
