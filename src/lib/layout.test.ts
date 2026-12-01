import { describe, expect, it } from 'vitest'
import {
  baseUnit,
  computeLayout,
  coverCrop,
  deviceBounds,
  fitAspect,
  fitRotated,
  FRAME_ASPECT,
  frameGeometry,
  gradientLine,
  resolveFrame,
} from './layout'
import { STORE_SIZES } from './sizes'
import type { DrawnFrame, FrameKind, LayoutKind, Rect } from './types'

const LAYOUTS: LayoutKind[] = ['caption-top', 'caption-bottom', 'tilted', 'two-devices']
const FRAMES: FrameKind[] = ['iphone', 'android', 'none']
const overlapY = (a: Rect, b: Rect) => Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))

describe('fitAspect', () => {
  it('fills height when width allows', () => {
    expect(fitAspect(0.5, 1000, 1000)).toEqual({ w: 500, h: 1000 })
  })
  it('is limited by width when needed', () => {
    const r = fitAspect(2, 1000, 1000)
    expect(r.w).toBe(1000)
    expect(r.h).toBe(500)
  })
})

describe('resolveFrame', () => {
  it('uses tablet frames on iPad-shaped canvases only', () => {
    expect(resolveFrame('iphone', 2064, 2752)).toBe('tablet')
    expect(resolveFrame('android', 2064, 2752)).toBe('tablet')
    expect(resolveFrame('iphone', 1320, 2868)).toBe('iphone')
    expect(resolveFrame('android', 1080, 1920)).toBe('android')
    expect(resolveFrame('none', 2064, 2752)).toBe('none')
  })

  it('uses the foldable frame on iPhone Duo sizes, whatever phone frame is picked', () => {
    expect(resolveFrame('iphone', 1398, 2034, 'foldable')).toBe('foldable')
    expect(resolveFrame('android', 2007, 2853, 'foldable')).toBe('foldable')
    expect(resolveFrame('none', 2007, 2853, 'foldable')).toBe('none')
    // Without the size table's hint, the same aspect would read as a tablet.
    expect(resolveFrame('iphone', 1398, 2034)).toBe('tablet')
  })
})

describe('baseUnit', () => {
  it('is the width on phones and height-capped on tablets', () => {
    expect(baseUnit(1320, 2868)).toBe(1320)
    expect(baseUnit(2064, 2752)).toBeCloseTo(2752 * 0.4615)
  })
})

describe('computeLayout', () => {
  for (const size of STORE_SIZES) {
    for (const layout of LAYOUTS) {
      for (const frame of FRAMES) {
        const name = `${size.id} / ${layout} / ${frame}`
        const L = computeLayout(size.width, size.height, layout, frame, size.canvas)

        it(`${name}: devices keep the frame aspect ratio`, () => {
          for (const d of L.devices) expect(d.w / d.h).toBeCloseTo(FRAME_ASPECT[L.frame], 6)
        })

        it(`${name}: caption sits inside the canvas`, () => {
          const c = L.caption
          expect(c.x).toBeGreaterThanOrEqual(0)
          expect(c.y).toBeGreaterThanOrEqual(0)
          expect(c.x + c.w).toBeLessThanOrEqual(size.width)
          expect(c.y + c.h).toBeLessThanOrEqual(size.height)
        })

        it(`${name}: devices never cover the caption`, () => {
          for (const d of L.devices) expect(overlapY(deviceBounds(d), L.caption)).toBeLessThanOrEqual(size.height * 0.02)
        })

        it(`${name}: devices stay horizontally on canvas`, () => {
          for (const d of L.devices) {
            const b = deviceBounds(d)
            expect(b.x).toBeGreaterThanOrEqual(-1)
            expect(b.x + b.w).toBeLessThanOrEqual(size.width + 1)
          }
        })

        if (layout !== 'tilted') {
          it(`${name}: devices stay vertically on canvas`, () => {
            for (const d of L.devices) {
              const b = deviceBounds(d)
              expect(b.y).toBeGreaterThanOrEqual(0)
              expect(b.y + b.h).toBeLessThanOrEqual(size.height)
            }
          })
        }
      }
    }
  }

  it('puts the caption above the device for caption-top and below for caption-bottom', () => {
    const top = computeLayout(1320, 2868, 'caption-top', 'iphone')
    expect(top.caption.y + top.caption.h).toBeLessThanOrEqual(deviceBounds(top.devices[0]).y)
    const bottom = computeLayout(1320, 2868, 'caption-bottom', 'iphone')
    const b = deviceBounds(bottom.devices[0])
    expect(b.y + b.h).toBeLessThanOrEqual(bottom.caption.y)
  })

  it('tilted layout rotates the device and lets it bleed off the bottom', () => {
    const L = computeLayout(1320, 2868, 'tilted', 'iphone')
    expect(L.devices[0].rotation).toBeLessThan(0)
    const b = deviceBounds(L.devices[0])
    expect(b.y + b.h).toBeGreaterThan(2868)
    expect(L.devices[0].cy).toBeLessThan(2868)
  })

  it('two-devices draws the secondary screen at the back and the primary in front', () => {
    const L = computeLayout(1320, 2868, 'two-devices', 'iphone')
    expect(L.devices.map((d) => d.screen)).toEqual([1, 0])
    expect(L.devices[0].cx).toBeLessThan(L.devices[1].cx)
    // They overlap, which is the point of the layout.
    expect(L.devices[1].cx - L.devices[0].cx).toBeLessThan(L.devices[0].w)
  })

  it('scales proportionally between similar sizes', () => {
    const a = computeLayout(1320, 2868, 'caption-top', 'iphone')
    const b = computeLayout(1290, 2796, 'caption-top', 'iphone')
    const ratio = 1290 / 1320
    expect(b.devices[0].h / a.devices[0].h).toBeCloseTo(ratio, 1)
    expect(b.unit / a.unit).toBeCloseTo(ratio, 6)
  })
})

describe('frameGeometry', () => {
  const frames: DrawnFrame[] = ['iphone', 'android', 'tablet', 'foldable', 'none']
  for (const f of frames) {
    it(`${f}: screen sits inside the body and the camera inside the screen area`, () => {
      const w = 600
      const h = w / FRAME_ASPECT[f]
      const g = frameGeometry(f, w, h)
      expect(g.screen.x).toBeGreaterThanOrEqual(0)
      expect(g.screen.y).toBeGreaterThanOrEqual(0)
      expect(g.screen.x + g.screen.w).toBeLessThanOrEqual(w)
      expect(g.screen.y + g.screen.h).toBeLessThanOrEqual(h)
      expect(g.screenRadius).toBeGreaterThan(0)
      expect(g.screenRadius).toBeLessThanOrEqual(g.outerRadius)
      if (g.camera) {
        expect(g.camera.x).toBeGreaterThan(0)
        expect(g.camera.x + g.camera.w).toBeLessThan(w)
        // Centred horizontally.
        expect(g.camera.x + g.camera.w / 2).toBeCloseTo(w / 2, 6)
      }
    })
  }
  it('has no camera or buttons when unframed', () => {
    const g = frameGeometry('none', 400, 800)
    expect(g.camera).toBeNull()
    expect(g.buttons).toEqual([])
    expect(g.screen).toEqual({ x: 0, y: 0, w: 400, h: 800 })
  })
})

describe('coverCrop', () => {
  it('crops the sides of a wider source', () => {
    expect(coverCrop(2000, 1000, 500, 500)).toEqual({ x: 500, y: 0, w: 1000, h: 1000 })
  })
  it('crops the bottom of a taller source, top-anchored', () => {
    expect(coverCrop(1000, 3000, 500, 1000)).toEqual({ x: 0, y: 0, w: 1000, h: 2000 })
  })
  it('centres vertically when not top-anchored', () => {
    expect(coverCrop(1000, 3000, 500, 1000, false)).toEqual({ x: 0, y: 500, w: 1000, h: 2000 })
  })
  it('keeps the destination aspect ratio', () => {
    const r = coverCrop(1179, 2556, 600, 1300)
    expect(r.w / r.h).toBeCloseTo(600 / 1300, 6)
  })
})

describe('gradientLine', () => {
  it('180deg runs top to bottom like CSS', () => {
    const g = gradientLine(180, 100, 200)
    expect(g.x0).toBeCloseTo(50)
    expect(g.y0).toBeCloseTo(0)
    expect(g.x1).toBeCloseTo(50)
    expect(g.y1).toBeCloseTo(200)
  })
  it('90deg runs left to right', () => {
    const g = gradientLine(90, 100, 200)
    expect(g.x0).toBeCloseTo(0)
    expect(g.x1).toBeCloseTo(100)
    expect(g.y0).toBeCloseTo(100)
  })
})

describe('fitRotated', () => {
  it('equals fitAspect with no rotation', () => {
    const r = fitRotated(0.5, 1000, 1000, 0)
    expect(r.w).toBeCloseTo(500)
    expect(r.h).toBeCloseTo(1000)
  })
  it('keeps the rotated bounding box inside the limits', () => {
    for (const deg of [-15, -9, 4, 12]) {
      const r = fitRotated(0.49, 1100, 2000, (deg * Math.PI) / 180)
      expect(r.bw).toBeLessThanOrEqual(1100 + 1e-6)
      expect(r.bh).toBeLessThanOrEqual(2000 + 1e-6)
      expect(r.w / r.h).toBeCloseTo(0.49)
    }
  })
})
