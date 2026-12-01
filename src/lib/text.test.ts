import { describe, expect, it } from 'vitest'
import { fitText, layoutCaption, wrapText, type Measure } from './text'

// Monospace stand-in: every character is 0.5em wide.
const measure: Measure = (text, size) => text.length * size * 0.5

describe('wrapText', () => {
  it('wraps greedily at word boundaries', () => {
    // 10px font → 5px per char, 50px max = 10 chars per line.
    expect(wrapText(measure, 'one two three four', 10, 800, 50)).toEqual(['one two', 'three four'])
  })
  it('honours explicit line breaks', () => {
    expect(wrapText(measure, 'a\nb', 10, 800, 1000)).toEqual(['a', 'b'])
  })
  it('keeps over-long words whole', () => {
    expect(wrapText(measure, 'supercalifragilistic', 10, 800, 20)).toEqual(['supercalifragilistic'])
  })
  it('breaks Japanese and Chinese text, which has no spaces', () => {
    // 10px font, 5px per char, 30px = 6 chars per line.
    const lines = wrapText(measure, '毎日のお金をひと目で確認できます', 10, 800, 30)
    expect(lines.length).toBeGreaterThan(1)
    expect(lines.join('')).toBe('毎日のお金をひと目で確認できます')
    for (const l of lines) expect(l.length).toBeLessThanOrEqual(6)
    const zh = wrapText(measure, '所有账户一目了然', 10, 800, 20)
    expect(zh.join('')).toBe('所有账户一目了然')
    expect(zh.length).toBeGreaterThan(1)
  })
  it('never starts a line with closing punctuation', () => {
    const lines = wrapText(measure, 'あいう。えお', 10, 800, 15)
    for (const l of lines) expect(l[0]).not.toBe('。')
  })
  it('joins mixed Latin and Japanese without inventing spaces', () => {
    expect(wrapText(measure, 'Ledgerlyで送金', 10, 800, 1000)).toEqual(['Ledgerlyで送金'])
  })
})

describe('fitText', () => {
  const opts = { maxWidth: 500, maxHeight: 300, maxSize: 100, minSize: 20, maxLines: 3, weight: 800, lineHeight: 1.1 }
  it('keeps the max size when it fits', () => {
    const r = fitText(measure, 'Hi', opts)
    expect(r.fontSize).toBe(100)
    expect(r.lines).toEqual(['Hi'])
  })
  it('shrinks long text until it fits the box and line limit', () => {
    const r = fitText(measure, 'Track every single naira across all of your many accounts', opts)
    expect(r.fontSize).toBeLessThan(100)
    expect(r.lines.length).toBeLessThanOrEqual(3)
    expect(r.height).toBeLessThanOrEqual(300)
    for (const l of r.lines) expect(measure(l, r.fontSize, 800)).toBeLessThanOrEqual(500)
  })
  it('never goes below the minimum size', () => {
    const r = fitText(measure, 'word '.repeat(200), opts)
    expect(r.fontSize).toBe(20)
  })
  it('returns no lines for empty text', () => {
    expect(fitText(measure, '   ', opts)).toMatchObject({ lines: [], height: 0 })
  })
})

describe('layoutCaption', () => {
  const box = { x: 0, y: 100, w: 1200, h: 600 }
  it('centres the block vertically and stacks subtitle under title', () => {
    const c = layoutCaption(measure, 'Send money fast', 'Free transfers', box, 1320)
    const total = c.title.height + c.gap + c.subtitle.height
    expect(c.title.y).toBeCloseTo(box.y + (box.h - total) / 2)
    expect(c.subtitle.y).toBeCloseTo(c.title.y + c.title.height + c.gap)
    expect(c.subtitle.fontSize).toBeLessThan(c.title.fontSize)
    expect(c.subtitle.y + c.subtitle.height).toBeLessThanOrEqual(box.y + box.h + 0.001)
  })
  it('has no gap without a subtitle', () => {
    const c = layoutCaption(measure, 'Title only', '', box, 1320)
    expect(c.gap).toBe(0)
    expect(c.subtitle.lines).toEqual([])
  })
  it('supports top and bottom alignment', () => {
    const top = layoutCaption(measure, 'A', 'B', box, 1320, 'top')
    expect(top.title.y).toBe(box.y)
    const bottom = layoutCaption(measure, 'A', 'B', box, 1320, 'bottom')
    expect(bottom.subtitle.y + bottom.subtitle.height).toBeCloseTo(box.y + box.h)
  })
})
