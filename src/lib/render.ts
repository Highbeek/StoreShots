import { computeLayout, coverCrop, frameGeometry, gradientLine, type DevicePlacement } from './layout'
import { lineRuns, parseMarks, type Run } from './highlight'
import { FALLBACK_STACK, SYSTEM_TEXT_STYLE, type TextStyle } from './fonts'
import { layoutCaption, type Measure } from './text'
import type { CanvasKind, DrawnFrame, FrameStyle, Panorama, Slide } from './types'

/** Used for the "Drop a screenshot" placeholder. */
const UI_STACK = FALLBACK_STACK

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
export type ImageSource = HTMLImageElement | ImageBitmap

export interface ImageLookup {
  get(id: string): ImageSource | undefined
}

const font = (size: number, weight: number, stack = UI_STACK) => `${weight} ${size}px ${stack}`

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

function imgSize(img: ImageSource) {
  return 'naturalWidth' in img ? { w: img.naturalWidth, h: img.naturalHeight } : { w: img.width, h: img.height }
}

function drawCover(ctx: Ctx, img: ImageSource, x: number, y: number, w: number, h: number, anchorTop: boolean) {
  const { w: sw, h: sh } = imgSize(img)
  if (!sw || !sh) return
  const crop = coverCrop(sw, sh, w, h, anchorTop)
  ctx.drawImage(img, crop.x, crop.y, crop.w, crop.h, x, y, w, h)
}

export interface PanoramaSlice {
  panorama: Panorama
  /** This slide's position in the strip (0-based) and the number of slides in it. */
  index: number
  count: number
}

/** Draws slice `index` of a panorama `count` slides wide, as if the slides stood side by side. */
function drawPanorama(ctx: Ctx, slice: PanoramaSlice, W: number, H: number, images: ImageLookup) {
  const { panorama: p, index, count } = slice
  const n = Math.max(1, count)
  const stripW = W * n
  if (p.kind === 'image') {
    const img = p.imageId ? images.get(p.imageId) : undefined
    if (!img) return
    const { w: sw, h: sh } = imgSize(img)
    if (!sw || !sh) return
    const crop = coverCrop(sw, sh, stripW, H, false)
    const sliceW = crop.w / n
    ctx.drawImage(img, crop.x + sliceW * index, crop.y, sliceW, crop.h, 0, 0, W, H)
    if (p.dim > 0) {
      ctx.fillStyle = `rgba(0,0,0,${Math.min(0.8, p.dim)})`
      ctx.fillRect(0, 0, W, H)
    }
    return
  }
  const g = gradientLine(p.angle, stripW, H)
  const offset = W * index
  const grad = ctx.createLinearGradient(g.x0 - offset, g.y0, g.x1 - offset, g.y1)
  grad.addColorStop(0, p.from)
  grad.addColorStop(0.5, p.via)
  grad.addColorStop(1, p.to)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)
}

function drawBackground(ctx: Ctx, slide: Slide, W: number, H: number, images: ImageLookup, pano?: PanoramaSlice) {
  const bg = slide.background
  ctx.fillStyle = bg.kind === 'panorama' && pano ? pano.panorama.from : bg.color
  ctx.fillRect(0, 0, W, H)
  if (bg.kind === 'panorama') {
    if (pano) drawPanorama(ctx, pano, W, H, images)
  } else if (bg.kind === 'gradient') {
    const g = gradientLine(bg.angle, W, H)
    const grad = ctx.createLinearGradient(g.x0, g.y0, g.x1, g.y1)
    grad.addColorStop(0, bg.from)
    grad.addColorStop(1, bg.to)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, W, H)
  } else if (bg.kind === 'image') {
    const img = bg.imageId ? images.get(bg.imageId) : undefined
    if (img) {
      drawCover(ctx, img, 0, 0, W, H, false)
      if (bg.dim > 0) {
        ctx.fillStyle = `rgba(0,0,0,${Math.min(0.8, bg.dim)})`
        ctx.fillRect(0, 0, W, H)
      }
    }
  }
}

const BODY: Record<FrameStyle, { body: string; edge: string; button: string; camera: string }> = {
  dark: { body: '#16171a', edge: 'rgba(255,255,255,0.18)', button: '#2a2b30', camera: '#050506' },
  light: { body: '#e4e5e9', edge: 'rgba(255,255,255,0.9)', button: '#c9cbd1', camera: '#0b0b0d' },
}

function drawPlaceholder(ctx: Ctx, x: number, y: number, w: number, h: number) {
  const grad = ctx.createLinearGradient(x, y, x, y + h)
  grad.addColorStop(0, '#2b2f3a')
  grad.addColorStop(1, '#3b4150')
  ctx.fillStyle = grad
  ctx.fillRect(x, y, w, h)
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = font(w * 0.07, 600)
  ctx.fillText('Drop a screenshot', x + w / 2, y + h / 2)
}

function drawDevice(
  ctx: Ctx,
  d: DevicePlacement,
  frame: DrawnFrame,
  style: FrameStyle,
  img: ImageSource | undefined,
) {
  const geo = frameGeometry(frame, d.w, d.h)
  const colors = BODY[style]
  ctx.save()
  ctx.translate(d.cx, d.cy)
  ctx.rotate(d.rotation)
  ctx.translate(-d.w / 2, -d.h / 2)

  // Buttons first so the body overlaps their inner edge.
  ctx.fillStyle = colors.button
  for (const b of geo.buttons) {
    roundRect(ctx, b.x, b.y, b.w, b.h, Math.min(b.w, b.h) / 2)
    ctx.fill()
  }

  // Body with soft drop shadow.
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.35)'
  ctx.shadowBlur = d.w * 0.08
  ctx.shadowOffsetY = d.w * 0.03
  roundRect(ctx, 0, 0, d.w, d.h, geo.outerRadius)
  ctx.fillStyle = frame === 'none' ? '#000' : colors.body
  ctx.fill()
  ctx.restore()

  // Screen.
  const s = geo.screen
  ctx.save()
  roundRect(ctx, s.x, s.y, s.w, s.h, geo.screenRadius)
  ctx.clip()
  if (img) drawCover(ctx, img, s.x, s.y, s.w, s.h, true)
  else drawPlaceholder(ctx, s.x, s.y, s.w, s.h)
  ctx.restore()

  // Camera cut-out.
  if (geo.camera) {
    const c = geo.camera
    ctx.fillStyle = colors.camera
    if (c.kind === 'pill') roundRect(ctx, c.x, c.y, c.w, c.h, c.h / 2)
    else {
      ctx.beginPath()
      ctx.arc(c.x + c.w / 2, c.y + c.h / 2, c.w / 2, 0, Math.PI * 2)
    }
    ctx.fill()
  }

  // Edge highlight.
  if (frame !== 'none') {
    roundRect(ctx, d.w * 0.004, d.w * 0.004, d.w * 0.992, d.h - d.w * 0.008, geo.outerRadius)
    ctx.strokeStyle = colors.edge
    ctx.lineWidth = Math.max(1, d.w * 0.006)
    ctx.stroke()
  }
  ctx.restore()
}

export function canvasMeasure(ctx: Ctx, stack = SYSTEM_TEXT_STYLE.stack): Measure {
  return (text, size, weight) => {
    ctx.font = font(size, weight, stack)
    return ctx.measureText(text).width
  }
}

export interface RenderOptions {
  /** Lay caption text out right to left (Arabic, Hebrew). */
  rtl?: boolean
  /** Caption font and weights. Defaults to the system font. */
  text?: TextStyle
  /** Screen shape of the target size (see StoreSize.canvas). */
  canvas?: CanvasKind
  /** Needed when the slide's background is 'panorama'. */
  panorama?: PanoramaSlice
}

/** Draws one centred line, switching colour between runs. */
function drawRuns(ctx: Ctx, runs: Run[], cx: number, y: number, rtl: boolean, color: string, highlight: string) {
  if (runs.length <= 1) {
    ctx.fillStyle = runs[0]?.highlight ? highlight : color
    ctx.textAlign = 'center'
    ctx.fillText(runs.map((r) => r.text).join(''), cx, y)
    return
  }
  const total = ctx.measureText(runs.map((r) => r.text).join('')).width
  // Runs are in reading order: left to right, or right to left for Arabic and Hebrew.
  let x = rtl ? cx + total / 2 : cx - total / 2
  ctx.textAlign = rtl ? 'right' : 'left'
  for (const run of runs) {
    ctx.fillStyle = run.highlight ? highlight : color
    ctx.fillText(run.text, x, y)
    const w = ctx.measureText(run.text).width
    x += rtl ? -w : w
  }
}

/** Draws a slide at W × H output pixels. The context may be pre-scaled for previews. */
export function renderSlide(ctx: Ctx, slide: Slide, W: number, H: number, images: ImageLookup, opts: RenderOptions = {}) {
  ctx.save()
  ctx.textAlign = 'left'
  ctx.direction = 'ltr'
  drawBackground(ctx, slide, W, H, images, opts.panorama)

  const layout = computeLayout(W, H, slide.layout, slide.frame, opts.canvas)
  for (const d of layout.devices) {
    const id = d.screen === 1 ? (slide.secondaryScreenshotId ?? slide.screenshotId) : slide.screenshotId
    drawDevice(ctx, d, layout.frame, slide.frameStyle, id ? images.get(id) : undefined)
  }

  const style = opts.text ?? SYSTEM_TEXT_STYLE
  const weights = { title: style.titleWeight, subtitle: style.subtitleWeight }
  const title = parseMarks(slide.title)
  const subtitle = parseMarks(slide.subtitle)
  const cap = layoutCaption(
    canvasMeasure(ctx, style.stack),
    title.text,
    subtitle.text,
    layout.caption,
    layout.unit,
    layout.captionAlign,
    weights,
  )
  const rtl = opts.rtl === true
  ctx.direction = rtl ? 'rtl' : 'ltr'
  ctx.textBaseline = 'top'
  const cx = layout.caption.x + layout.caption.w / 2
  const draw = (block: typeof cap.title, marked: typeof title) => {
    lineRuns(block.lines, marked).forEach((runs, i) => {
      const y = block.y + i * block.lineHeight + (block.lineHeight - block.fontSize) / 2
      drawRuns(ctx, runs, cx, y, rtl, slide.textColor, slide.highlightColor)
    })
  }
  ctx.font = font(cap.title.fontSize, weights.title, style.stack)
  draw(cap.title, title)
  ctx.globalAlpha = 0.85
  ctx.font = font(cap.subtitle.fontSize, weights.subtitle, style.stack)
  draw(cap.subtitle, subtitle)
  ctx.restore()
}
