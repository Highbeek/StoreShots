import type { Rect } from './types'

/** Returns the rendered width of `text` at `fontSize`. Injected so the maths is testable without a canvas. */
export type Measure = (text: string, fontSize: number, weight: number) => number

/** Scripts written without spaces between words: Han, kana, Thai, Lao, Khmer, Myanmar. */
const NO_SPACE_SCRIPT = /[฀-໿က-႟ក-៿぀-ヿ㐀-䶿一-鿿豈-﫿]/
/** Punctuation that must not start a line (kept with the text before it). */
const NO_LINE_START = /^[、。，．,.!?！？:;：；)\]}）」』】〉》”’ー々〜…]+$/
/** Punctuation that must not end a line (kept with the text after it). */
const NO_LINE_END = /^[([{（「『【〈《“‘]+$/

let segmenter: Intl.Segmenter | null | undefined
function segments(word: string): string[] {
  if (segmenter === undefined) segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'word' }) : null
  return segmenter ? [...segmenter.segment(word)].map((s) => s.segment) : Array.from(word)
}

/**
 * Splits a space-free run (e.g. Japanese) into pieces a line may break between,
 * keeping closing punctuation with the piece before and opening punctuation with the piece after.
 */
function breakPieces(word: string): string[] {
  if (!NO_SPACE_SCRIPT.test(word)) return [word]
  const pieces: string[] = []
  let carry = ''
  for (const seg of segments(word)) {
    if (NO_LINE_START.test(seg) && pieces.length && !carry) pieces[pieces.length - 1] += seg
    else if (NO_LINE_END.test(seg)) carry += seg
    else {
      pieces.push(carry + seg)
      carry = ''
    }
  }
  if (carry && pieces.length) pieces[pieces.length - 1] += carry
  else if (carry) pieces.push(carry)
  return pieces
}

/**
 * Greedy word wrap. Explicit "\n" always breaks. Lines break at spaces, and also between
 * words in scripts that don't use spaces (Japanese, Chinese, Thai…). Other words longer than
 * the line are kept whole.
 */
export function wrapText(measure: Measure, text: string, fontSize: number, weight: number, maxWidth: number): string[] {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    // Each token carries the separator that goes before it when it shares a line.
    const tokens = paragraph
      .split(/\s+/)
      .filter(Boolean)
      .flatMap((word) => breakPieces(word).map((piece, i) => ({ piece, sep: i === 0 ? ' ' : '' })))
    if (tokens.length === 0) {
      lines.push('')
      continue
    }
    let line = tokens[0].piece
    for (const { piece, sep } of tokens.slice(1)) {
      const candidate = line + sep + piece
      if (measure(candidate, fontSize, weight) <= maxWidth) {
        line = candidate
      } else {
        lines.push(line)
        line = piece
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
  weights: { title: number; subtitle: number } = { title: TITLE_WEIGHT, subtitle: SUBTITLE_WEIGHT },
): CaptionLayout {
  const gap = subtitle.trim() && title.trim() ? unit * 0.028 : 0
  const titleFit = fitText(measure, title, {
    maxWidth: box.w,
    maxHeight: box.h * (subtitle.trim() ? 0.7 : 1),
    maxSize: unit * 0.088,
    minSize: unit * 0.05,
    maxLines: 3,
    weight: weights.title,
    lineHeight: 1.12,
  })
  const subFit = fitText(measure, subtitle, {
    maxWidth: box.w,
    maxHeight: Math.max(0, box.h - titleFit.height - gap),
    maxSize: unit * 0.046,
    minSize: unit * 0.03,
    maxLines: 3,
    weight: weights.subtitle,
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
