/**
 * Minimal PNG encoder that writes 8-bit RGB (colour type 2, no alpha channel).
 *
 * canvas.toBlob('image/png') always produces RGBA, and both App Store Connect and
 * Google Play reject screenshots with an alpha channel. Compression uses the
 * browser's built-in CompressionStream('deflate'), which emits the zlib stream PNG needs.
 */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

export function crc32(bytes: Uint8Array, start = 0, end = bytes.length): number {
  let c = 0xffffffff
  for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length)
  const view = new DataView(out.buffer)
  view.setUint32(0, data.length)
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i)
  out.set(data, 8)
  view.setUint32(8 + data.length, crc32(out, 4, 8 + data.length))
  return out
}

/**
 * Converts RGBA pixels to filtered RGB scanlines. Each row picks the filter
 * (None, Sub, Up or Paeth) with the smallest sum of absolute values, the usual heuristic.
 */
export function filterScanlines(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number): Uint8Array {
  const stride = width * 3
  const out = new Uint8Array((stride + 1) * height)
  let prev = new Uint8Array(stride)
  let cur = new Uint8Array(stride)
  const candidates = [new Uint8Array(stride), new Uint8Array(stride), new Uint8Array(stride), new Uint8Array(stride)]

  for (let y = 0; y < height; y++) {
    // Drop alpha. The canvas is fully opaque, but composite over white just in case.
    for (let x = 0, s = y * width * 4, d = 0; x < width; x++, s += 4, d += 3) {
      const a = rgba[s + 3]
      if (a === 255) {
        cur[d] = rgba[s]
        cur[d + 1] = rgba[s + 1]
        cur[d + 2] = rgba[s + 2]
      } else {
        const f = a / 255
        cur[d] = Math.round(rgba[s] * f + 255 * (1 - f))
        cur[d + 1] = Math.round(rgba[s + 1] * f + 255 * (1 - f))
        cur[d + 2] = Math.round(rgba[s + 2] * f + 255 * (1 - f))
      }
    }

    const [none, sub, up, paeth] = candidates
    const sums = [0, 0, 0, 0]
    for (let i = 0; i < stride; i++) {
      const v = cur[i]
      const left = i >= 3 ? cur[i - 3] : 0
      const above = prev[i]
      const upLeft = i >= 3 ? prev[i - 3] : 0
      none[i] = v
      sub[i] = (v - left) & 0xff
      up[i] = (v - above) & 0xff
      const p = left + above - upLeft
      const pa = Math.abs(p - left)
      const pb = Math.abs(p - above)
      const pc = Math.abs(p - upLeft)
      const pred = pa <= pb && pa <= pc ? left : pb <= pc ? above : upLeft
      paeth[i] = (v - pred) & 0xff
      sums[0] += none[i] < 128 ? none[i] : 256 - none[i]
      sums[1] += sub[i] < 128 ? sub[i] : 256 - sub[i]
      sums[2] += up[i] < 128 ? up[i] : 256 - up[i]
      sums[3] += paeth[i] < 128 ? paeth[i] : 256 - paeth[i]
    }
    let best = 0
    for (let f = 1; f < 4; f++) if (sums[f] < sums[best]) best = f
    const filterType = [0, 1, 2, 4][best]
    const rowStart = y * (stride + 1)
    out[rowStart] = filterType
    out.set(candidates[best], rowStart + 1)
    ;[prev, cur] = [cur, prev]
  }
  return out
}

async function deflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

export const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])

export async function encodeRgbPng(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number): Promise<Uint8Array> {
  if (rgba.length !== width * height * 4) throw new Error('Pixel buffer does not match width × height')
  const ihdr = new Uint8Array(13)
  const v = new DataView(ihdr.buffer)
  v.setUint32(0, width)
  v.setUint32(4, height)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // colour type: truecolour, no alpha
  ihdr[10] = 0 // compression
  ihdr[11] = 0 // filter
  ihdr[12] = 0 // interlace

  const idat = await deflate(filterScanlines(rgba, width, height))
  const parts = [PNG_SIGNATURE, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', new Uint8Array(0))]
  const total = parts.reduce((n, p) => n + p.length, 0)
  const out = new Uint8Array(total)
  let o = 0
  for (const p of parts) {
    out.set(p, o)
    o += p.length
  }
  return out
}
