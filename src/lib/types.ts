export type FrameKind = 'iphone' | 'android' | 'none'
/** The frame actually drawn. Phone frames turn into a generic tablet on tablet-shaped canvases. */
export type DrawnFrame = FrameKind | 'tablet'
export type FrameStyle = 'dark' | 'light'
export type LayoutKind = 'caption-top' | 'caption-bottom' | 'tilted' | 'two-devices'
export type BackgroundKind = 'solid' | 'gradient' | 'image'

export interface Background {
  kind: BackgroundKind
  color: string
  from: string
  to: string
  /** Gradient angle in degrees, 0 = bottom to top, 90 = left to right, 180 = top to bottom. */
  angle: number
  imageId: string | null
  /** Darkening overlay over a background image, 0..0.8. */
  dim: number
}

export interface Slide {
  id: string
  title: string
  subtitle: string
  textColor: string
  background: Background
  frame: FrameKind
  frameStyle: FrameStyle
  layout: LayoutKind
  screenshotId: string | null
  /** Used by the two-devices layout (the device at the back). */
  secondaryScreenshotId: string | null
}

export interface Project {
  version: 1
  name: string
  slides: Slide[]
  exportSizeIds: string[]
  previewSizeId: string
}

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export const LAYOUT_LABELS: Record<LayoutKind, string> = {
  'caption-top': 'Caption above',
  'caption-bottom': 'Caption below',
  tilted: 'Tilted',
  'two-devices': 'Two devices',
}

export const FRAME_LABELS: Record<FrameKind, string> = {
  iphone: 'iPhone (generic)',
  android: 'Android (generic)',
  none: 'No frame',
}
