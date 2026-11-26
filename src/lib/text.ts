import type { Rect } from './types'

/** Returns the rendered width of `text` at `fontSize`. Injected so the maths is testable without a canvas. */
export type Measure = (text: string, fontSize: number, weight: number) => number

/** Greedy word wrap. Explicit "\n" always breaks. Words longer than the line are kept whole. */
export function wrapText(measure: Measure, text: string, fontSize: number, weight: number, maxWidth: number): string[] {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    const words = paragraph.split(/\s+/).filter(Boolean)
    if (words.length === 0) {
      lines.push('')
      continue
    }
    let line = words[0]
    for (const word of words.slice(1)) {
      const candidate = `${line} ${word}`
      if (measure(candidate, fontSize, weight) <= maxWidth) {
        line = candidate
      } else {
        lines.push(line)
        line = word
      }
    }
    lines.push(line)
  }
  return lines
}

export interface FittedText {
  lines: string[]
  fontSize: number
  lineHeight: number
  height: number
}

/**
 * Largest font size (stepping down from `maxSize` to `minSize`) where the wrapped text
 * fits `maxWidth`, `maxHeight` and `maxLines`. Falls back to `minSize`.
 */
export function fitText(
  measure: Measure,
  text: string,
  opts: { maxWidth: number; maxHeight: number; maxSize: number; minSize: number; maxLines: number; weight: number; lineHeight: number },
): FittedText {
  const { maxWidth, maxHeight, maxSize, minSize, maxLines, weight, lineHeight } = opts
  if (!text.trim()) return { lines: [], fontSize: maxSize, lineHeight: maxSize * lineHeight, height: 0 }
  const step = Math.max(1, maxSize * 0.04)
  for (let size = maxSize; size >= minSize; size -= step) {
    const lines = wrapText(measure, text, size, weight, maxWidth)
    const widest = Math.max(...lines.map((l) => measure(l, size, weight)))
    const h = lines.length * size * lineHeight
    if (lines.length <= maxLines && h <= maxHeight && widest <= maxWidth) {
      return { lines, fontSize: size, lineHeight: size * lineHeight, height: h }
    }
  }
  const lines = wrapText(measure, text, minSize, weight, maxWidth)
  return { lines, fontSize: minSize, lineHeight: minSize * lineHeight, height: lines.length * minSize * lineHeight }
}

export interface CaptionLayout {
  title: FittedText & { y: number }
  subtitle: FittedText & { y: number }
  gap: number
}

export const TITLE_WEIGHT = 800
export const SUBTITLE_WEIGHT = 500

/**
 * Lays out a title and subtitle inside `box`. `unit` is the base typographic unit
 * (see layout.baseUnit). Returned y values are the top of the first line of each block.
 */
export function layoutCaption(
  measure: Measure,
  title: string,
  subtitle: string,
  box: Rect,
  unit: number,
  align: 'top' | 'center' | 'bottom' = 'center',
): CaptionLayout {
  const gap = subtitle.trim() && title.trim() ? unit * 0.028 : 0
  const titleFit = fitText(measure, title, {
    maxWidth: box.w,
    maxHeight: box.h * (subtitle.trim() ? 0.7 : 1),
    maxSize: unit * 0.088,
    minSize: unit * 0.05,
    maxLines: 3,
    weight: TITLE_WEIGHT,
    lineHeight: 1.12,
  })
  const subFit = fitText(measure, subtitle, {
    maxWidth: box.w,
    maxHeight: Math.max(0, box.h - titleFit.height - gap),
    maxSize: unit * 0.046,
    minSize: unit * 0.03,
    maxLines: 3,
    weight: SUBTITLE_WEIGHT,
    lineHeight: 1.3,
  })
  const total = titleFit.height + gap + subFit.height
  let top = box.y
  if (align === 'center') top = box.y + (box.h - total) / 2
  if (align === 'bottom') top = box.y + box.h - total
  return {
    title: { ...titleFit, y: top },
    subtitle: { ...subFit, y: top + titleFit.height + gap },
    gap,
  }
}
