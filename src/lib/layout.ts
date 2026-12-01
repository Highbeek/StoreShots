import type { CanvasKind, DrawnFrame, FrameKind, LayoutKind, Rect } from './types'

/**
 * Layout maths. Everything is expressed in output pixels of the target size,
 * so the same slide scales cleanly from a 1080px Play screenshot to a 2752px iPad one.
 */

/** Outer width / height of each frame body. */
export const FRAME_ASPECT: Record<DrawnFrame, number> = {
  iphone: 0.49,
  android: 0.47,
  tablet: 0.77,
  foldable: 0.715,
  none: 0.462,
}

/** Canvases wider than this (width / height) get a tablet frame instead of a phone. */
export const TABLET_CANVAS_ASPECT = 0.6

export function isTabletCanvas(width: number, height: number): boolean {
  return width / height > TABLET_CANVAS_ASPECT
}

/** The screen shape for a canvas: given explicitly by the size table, otherwise from its aspect ratio. */
export function canvasKind(width: number, height: number, kind?: CanvasKind): CanvasKind {
  return kind ?? (isTabletCanvas(width, height) ? 'tablet' : 'phone')
}

export function resolveFrame(frame: FrameKind, width: number, height: number, kind?: CanvasKind): DrawnFrame {
  if (frame === 'none') return 'none'
  const c = canvasKind(width, height, kind)
  return c === 'phone' ? frame : c
}

/**
 * Base typographic unit. On phones it is the canvas width; on wide (tablet) canvases
 * it is capped by height so captions don't become huge.
 */
export function baseUnit(width: number, height: number): number {
  return Math.min(width, height * 0.4615)
}

export interface DevicePlacement {
  /** Centre of the device. */
  cx: number
  cy: number
  w: number
  h: number
  /** Rotation in radians, clockwise. */
  rotation: number
  /** 0 = primary screenshot, 1 = secondary screenshot. */
  screen: 0 | 1
}

export interface SlideLayout {
  caption: Rect
  /** Vertical alignment of the caption block inside its rect. */
  captionAlign: 'top' | 'center' | 'bottom'
  /** In draw order: the first entry is drawn first (at the back). */
  devices: DevicePlacement[]
  frame: DrawnFrame
  unit: number
}

/** Largest w × h with the given aspect (w / h) that fits inside maxW × maxH. */
export function fitAspect(aspect: number, maxW: number, maxH: number): { w: number; h: number } {
  let h = maxH
  let w = h * aspect
  if (w > maxW) {
    w = maxW
    h = w / aspect
  }
  return { w, h }
}

const deg = (d: number) => (d * Math.PI) / 180

/** Horizontal distance from the canvas centre to each device centre in the two-devices layout, as a fraction of device width. */
export const TWO_DEVICE_OFFSET = 0.28

/**
 * Largest device (aspect = w / h) whose bounding box, once rotated by `rotation`,
 * fits inside maxW × maxH. Returns the device size and its rotated bounding box.
 */
export function fitRotated(aspect: number, maxW: number, maxH: number, rotation: number) {
  const cos = Math.abs(Math.cos(rotation))
  const sin = Math.abs(Math.sin(rotation))
  const h = Math.min(maxW / (aspect * cos + sin), maxH / (aspect * sin + cos))
  const w = h * aspect
  return { w, h, bw: w * cos + h * sin, bh: w * sin + h * cos }
}

export function computeLayout(
  width: number,
  height: number,
  layout: LayoutKind,
  frameKind: FrameKind,
  kind?: CanvasKind,
): SlideLayout {
  const frame = resolveFrame(frameKind, width, height, kind)
  const aspect = FRAME_ASPECT[frame]
  const unit = baseUnit(width, height)
  const padX = width * 0.07
  const contentW = width - padX * 2

  switch (layout) {
    case 'caption-bottom': {
      const area = { top: height * 0.045, bottom: height * 0.73 }
      const { w, h } = fitAspect(aspect, contentW, area.bottom - area.top)
      return {
        caption: { x: padX, y: height * 0.76, w: contentW, h: height * 0.2 },
        captionAlign: 'center',
        devices: [{ cx: width / 2, cy: (area.top + area.bottom) / 2, w, h, rotation: 0, screen: 0 }],
        frame,
        unit,
      }
    }
    case 'tilted': {
      // Larger device that bleeds off the bottom edge, rotated for energy.
      const rotation = deg(-9)
      const captionBottom = height * 0.25
      const bottom = height * 1.04
      const { w, h, bh } = fitRotated(aspect, contentW, bottom - captionBottom - height * 0.02, rotation)
      return {
        caption: { x: padX, y: height * 0.05, w: contentW, h: height * 0.2 },
        captionAlign: 'center',
        devices: [{ cx: width * 0.53, cy: bottom - bh / 2, w, h, rotation, screen: 0 }],
        frame,
        unit,
      }
    }
    case 'two-devices': {
      const area = { top: height * 0.28, bottom: height * 0.97 }
      const areaH = area.bottom - area.top
      const rotation = deg(4)
      const stagger = areaH * 0.025
      // Two overlapping devices, centres OVERLAP × w apart from the middle.
      // Solve for the largest h where the outer rotated edge stays inside the margin.
      const margin = width * 0.03
      const sin = Math.sin(rotation)
      const cos = Math.cos(rotation)
      const byWidth = (width / 2 - margin) / (TWO_DEVICE_OFFSET * aspect + (aspect * cos + sin) / 2)
      const byHeight = (areaH - stagger * 2) / (aspect * sin + cos)
      const h = Math.min(byWidth, byHeight)
      const w = h * aspect
      const offset = w * TWO_DEVICE_OFFSET
      const cy = (area.top + area.bottom) / 2
      return {
        caption: { x: padX, y: height * 0.05, w: contentW, h: height * 0.2 },
        captionAlign: 'center',
        devices: [
          { cx: width / 2 - offset, cy: cy - stagger, w, h, rotation: -rotation, screen: 1 },
          { cx: width / 2 + offset, cy: cy + stagger, w, h, rotation, screen: 0 },
        ],
        frame,
        unit,
      }
    }
    case 'caption-top':
    default: {
      const area = { top: height * 0.27, bottom: height * 0.965 }
      const { w, h } = fitAspect(aspect, contentW, area.bottom - area.top)
      return {
        caption: { x: padX, y: height * 0.05, w: contentW, h: height * 0.2 },
        captionAlign: 'center',
        devices: [{ cx: width / 2, cy: (area.top + area.bottom) / 2, w, h, rotation: 0, screen: 0 }],
        frame,
        unit,
      }
    }
  }
}

/** Axis-aligned bounding box of a rotated device. */
export function deviceBounds(d: DevicePlacement): Rect {
  const cos = Math.abs(Math.cos(d.rotation))
  const sin = Math.abs(Math.sin(d.rotation))
  const bw = d.w * cos + d.h * sin
  const bh = d.w * sin + d.h * cos
  return { x: d.cx - bw / 2, y: d.cy - bh / 2, w: bw, h: bh }
}

/* ---------------- Device frame geometry ---------------- */

export interface FrameGeometry {
  /** Corner radius of the outer body. */
  outerRadius: number
  /** Screen rect, relative to the device's top-left corner. */
  screen: Rect
  screenRadius: number
  /** Camera cut-out: a pill (iPhone), a circle (Android / tablet) or nothing. */
  camera: { kind: 'pill' | 'circle'; x: number; y: number; w: number; h: number } | null
  /** Hardware buttons, relative to the device's top-left (they sit just outside the body). */
  buttons: Rect[]
}

export function frameGeometry(frame: DrawnFrame, w: number, h: number): FrameGeometry {
  switch (frame) {
    case 'iphone': {
      const bezel = w * 0.034
      const outerRadius = w * 0.165
      const islandW = w * 0.29
      const islandH = w * 0.085
      const bw = w * 0.012
      return {
        outerRadius,
        screen: { x: bezel, y: bezel, w: w - bezel * 2, h: h - bezel * 2 },
        screenRadius: outerRadius - bezel,
        camera: { kind: 'pill', x: (w - islandW) / 2, y: bezel + w * 0.032, w: islandW, h: islandH },
        buttons: [
          { x: -bw, y: h * 0.16, w: bw, h: h * 0.045 }, // action
          { x: -bw, y: h * 0.235, w: bw, h: h * 0.075 }, // volume up
          { x: -bw, y: h * 0.325, w: bw, h: h * 0.075 }, // volume down
          { x: w, y: h * 0.25, w: bw, h: h * 0.12 }, // side
        ],
      }
    }
    case 'android': {
      const bezel = w * 0.03
      const outerRadius = w * 0.09
      const d = w * 0.052
      const bw = w * 0.012
      return {
        outerRadius,
        screen: { x: bezel, y: bezel, w: w - bezel * 2, h: h - bezel * 2 },
        screenRadius: outerRadius - bezel * 0.8,
        camera: { kind: 'circle', x: (w - d) / 2, y: bezel + w * 0.03, w: d, h: d },
        buttons: [
          { x: w, y: h * 0.18, w: bw, h: h * 0.08 }, // power
          { x: w, y: h * 0.3, w: bw, h: h * 0.14 }, // volume rocker
        ],
      }
    }
    case 'foldable': {
      // Generic wide foldable: thin bezel, softer corners than a tablet, pill camera.
      const bezel = w * 0.026
      const outerRadius = w * 0.085
      const pillW = w * 0.16
      const pillH = w * 0.05
      const bw = w * 0.01
      return {
        outerRadius,
        screen: { x: bezel, y: bezel, w: w - bezel * 2, h: h - bezel * 2 },
        screenRadius: outerRadius - bezel * 0.8,
        camera: { kind: 'pill', x: (w - pillW) / 2, y: bezel + w * 0.022, w: pillW, h: pillH },
        buttons: [
          { x: w, y: h * 0.2, w: bw, h: h * 0.1 }, // side
          { x: -bw, y: h * 0.2, w: bw, h: h * 0.07 }, // volume
        ],
      }
    }
    case 'tablet': {
      const bezel = w * 0.035
      const outerRadius = w * 0.055
      const d = w * 0.016
      return {
        outerRadius,
        screen: { x: bezel, y: bezel, w: w - bezel * 2, h: h - bezel * 2 },
        screenRadius: outerRadius - bezel * 0.7,
        camera: { kind: 'circle', x: (w - d) / 2, y: (bezel - d) / 2, w: d, h: d },
        buttons: [{ x: w * 0.78, y: -w * 0.008, w: w * 0.09, h: w * 0.008 }],
      }
    }
    case 'none':
    default:
      return {
        outerRadius: w * 0.075,
        screen: { x: 0, y: 0, w, h },
        screenRadius: w * 0.075,
        camera: null,
        buttons: [],
      }
  }
}

/**
 * "Cover" fit: scale the source so it fills the destination, cropping the overflow
 * equally on both sides (top-anchored when the source is taller, so status bars stay visible).
 */
export function coverCrop(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  anchorTop = true,
): Rect {
  const srcAspect = srcW / srcH
  const dstAspect = dstW / dstH
  if (srcAspect > dstAspect) {
    // Source is wider: crop the sides.
    const w = srcH * dstAspect
    return { x: (srcW - w) / 2, y: 0, w, h: srcH }
  }
  // Source is taller: crop the bottom (or both ends).
  const h = srcW / dstAspect
  return { x: 0, y: anchorTop ? 0 : (srcH - h) / 2, w: srcW, h }
}

/** Start and end points of a CSS-style linear gradient across a w × h box. */
export function gradientLine(angleDeg: number, w: number, h: number) {
  const a = (angleDeg * Math.PI) / 180
  // CSS: 0deg points up, 90deg points right.
  const dx = Math.sin(a)
  const dy = -Math.cos(a)
  // Half-length so the gradient reaches the corners (same as CSS).
  const half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2
  const cx = w / 2
  const cy = h / 2
  return { x0: cx - dx * half, y0: cy - dy * half, x1: cx + dx * half, y1: cy + dy * half }
}
