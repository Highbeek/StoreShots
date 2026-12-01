export type FrameKind = 'iphone' | 'android' | 'none'
/** The frame actually drawn. Phone frames turn into a generic tablet on tablet-shaped canvases. */
export type DrawnFrame = FrameKind | 'tablet' | 'foldable'
/** Shape of the target screen, which decides the frame drawn: a phone, a tablet or a wide foldable. */
export type CanvasKind = 'phone' | 'tablet' | 'foldable'
export type FrameStyle = 'dark' | 'light'
export type LayoutKind = 'caption-top' | 'caption-bottom' | 'tilted' | 'two-devices'
/** 'panorama' draws this slide's slice of the project-wide panorama (see Project.panorama). */
export type BackgroundKind = 'solid' | 'gradient' | 'image' | 'panorama'

/** One background that flows across every slide using the 'panorama' background, side by side. */
export interface Panorama {
  kind: 'gradient' | 'image'
  /** Gradient colours: left, middle, right (before rotating by `angle`). */
  from: string
  via: string
  to: string
  /** Gradient angle in degrees over the whole strip, as Background.angle. */
  angle: number
  imageId: string | null
  /** Darkening over the image, 0..0.8. */
  dim: number
}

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
  /** Colour of **highlighted** words in the caption. */
  highlightColor: string
  background: Background
  frame: FrameKind
  frameStyle: FrameStyle
  layout: LayoutKind
  screenshotId: string | null
  /** Used by the two-devices layout (the device at the back). */
  secondaryScreenshotId: string | null
  /**
   * Captions in the project's other languages, keyed by locale code. `title` and `subtitle`
   * above hold the main language (project.locales[0]). Empty fields fall back to it.
   */
  translations: Record<string, { title: string; subtitle: string }>
}

export interface FontChoice {
  /** A bundled font id (see fonts.ts), 'system', or 'custom' for an uploaded file. */
  id: string
  /** Blob id of the uploaded font file (IndexedDB), when id is 'custom'. */
  customId: string | null
  /** File name of the uploaded font, for display. */
  customName: string
}

export interface Project {
  version: 1
  name: string
  slides: Slide[]
  exportSizeIds: string[]
  previewSizeId: string
  /** Locale codes. The first one is the main language. Always at least one. */
  locales: string[]
  /** The language being previewed and edited. */
  activeLocale: string
  /** Caption font, shared by every slide. */
  font: FontChoice
  /** The background shared by slides whose background kind is 'panorama'. */
  panorama: Panorama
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
