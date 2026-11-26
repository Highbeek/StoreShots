import { computeLayout, coverCrop, frameGeometry, gradientLine, type DevicePlacement } from './layout'
import { layoutCaption, SUBTITLE_WEIGHT, TITLE_WEIGHT, type Measure } from './text'
import type { DrawnFrame, FrameStyle, Slide } from './types'

export const FONT_STACK =
  '"Inter", -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
export type ImageSource = HTMLImageElement | ImageBitmap

export interface ImageLookup {
  get(id: string): ImageSource | undefined
}

const font = (size: number, weight: number) => `${weight} ${size}px ${FONT_STACK}`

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

function drawBackground(ctx: Ctx, slide: Slide, W: number, H: number, images: ImageLookup) {
  const bg = slide.background
  ctx.fillStyle = bg.color
  ctx.fillRect(0, 0, W, H)
  if (bg.kind === 'gradient') {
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

export function canvasMeasure(ctx: Ctx): Measure {
  return (text, size, weight) => {
    ctx.font = font(size, weight)
    return ctx.measureText(text).width
  }
}

/** Draws a slide at W × H output pixels. The context may be pre-scaled for previews. */
export function renderSlide(ctx: Ctx, slide: Slide, W: number, H: number, images: ImageLookup) {
  ctx.save()
  ctx.textAlign = 'left'
  drawBackground(ctx, slide, W, H, images)

  const layout = computeLayout(W, H, slide.layout, slide.frame)
  for (const d of layout.devices) {
    const id = d.screen === 1 ? (slide.secondaryScreenshotId ?? slide.screenshotId) : slide.screenshotId
    drawDevice(ctx, d, layout.frame, slide.frameStyle, id ? images.get(id) : undefined)
  }

  const cap = layoutCaption(canvasMeasure(ctx), slide.title, slide.subtitle, layout.caption, layout.unit, layout.captionAlign)
  ctx.fillStyle = slide.textColor
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  const cx = layout.caption.x + layout.caption.w / 2
  ctx.font = font(cap.title.fontSize, TITLE_WEIGHT)
  cap.title.lines.forEach((line, i) => {
    ctx.fillText(line, cx, cap.title.y + i * cap.title.lineHeight + (cap.title.lineHeight - cap.title.fontSize) / 2)
  })
  ctx.globalAlpha = 0.85
  ctx.font = font(cap.subtitle.fontSize, SUBTITLE_WEIGHT)
  cap.subtitle.lines.forEach((line, i) => {
    ctx.fillText(
      line,
      cx,
      cap.subtitle.y + i * cap.subtitle.lineHeight + (cap.subtitle.lineHeight - cap.subtitle.fontSize) / 2,
    )
  })
  ctx.restore()
}
