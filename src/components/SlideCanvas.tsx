import { useEffect, useRef } from 'react'
import type { TextStyle } from '../lib/fonts'
import { stripMarks } from '../lib/highlight'
import { renderSlide, type ImageLookup, type PanoramaSlice } from '../lib/render'
import type { StoreSize } from '../lib/sizes'
import type { Slide } from '../lib/types'

interface Props {
  slide: Slide
  size: StoreSize
  images: ImageLookup
  /** Bumped whenever an image finishes loading, so previews redraw. */
  imagesVersion: number
  /** CSS height of the preview in px. */
  height: number
  label?: string
  /** Caption is right to left. */
  rtl?: boolean
  /** Caption font. */
  text?: TextStyle
  /** Bumped whenever a font finishes loading, so previews redraw with it. */
  fontsVersion?: number
  /** This slide's slice of the panorama background. */
  panorama?: PanoramaSlice
}

/** Live preview. Uses the exact export renderer, just scaled down. */
export function SlideCanvas({ slide, size, images, imagesVersion, height, label, rtl = false, text, fontsVersion = 0, panorama }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const cssW = Math.round((height * size.width) / size.height)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const scale = (height * dpr) / size.height
    canvas.width = Math.round(size.width * scale)
    canvas.height = Math.round(size.height * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    renderSlide(ctx, slide, size.width, size.height, images, { rtl, text, canvas: size.canvas, panorama })
  }, [slide, size, images, imagesVersion, height, rtl, text, fontsVersion, panorama])

  return (
    <canvas
      ref={ref}
      style={{ width: cssW, height }}
      className="slide-canvas"
      role="img"
      aria-label={label ?? `${stripMarks(slide.title)} preview at ${size.width}×${size.height}`}
    />
  )
}
