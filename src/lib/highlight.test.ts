import { describe, expect, it } from 'vitest'
import { hasMarks, lineRuns, parseMarks, stripMarks, toggleMarks } from './highlight'
import { wrapText, type Measure } from './text'

const measure: Measure = (text, size) => text.length * size * 0.5

describe('parseMarks', () => {
  it('strips ** and flags highlighted characters', () => {
    const m = parseMarks('Track **every** naira')
    expect(m.text).toBe('Track every naira')
    expect(m.marks.map((f) => (f ? 1 : 0)).join('')).toBe('00000011111000000')
  })
  it('keeps an unpaired ** as text', () => {
    expect(stripMarks('5 ** 2')).toBe('5 ** 2')
    expect(hasMarks('5 ** 2')).toBe(false)
    expect(stripMarks('**a** and **')).toBe('a and **')
  })
  it('handles several highlights, line breaks and emoji', () => {
    const m = parseMarks('**Fast**\nand **🔒 safe**')
    expect(m.text).toBe('Fast\nand 🔒 safe')
    expect(m.marks.length).toBe(m.text.length)
    expect(m.marks[m.text.indexOf('🔒')]).toBe(true)
  })
})

describe('lineRuns', () => {
  it('maps highlights onto wrapped lines', () => {
    const m = parseMarks('Track **every single** naira today')
    const lines = wrapText(measure, m.text, 10, 800, 60) // 12 chars per line
    const runs = lineRuns(lines, m)
    expect(runs.map((l) => l.map((r) => r.text).join(''))).toEqual(lines)
    const highlighted = runs.flat().filter((r) => r.highlight).map((r) => r.text.trim()).join(' ')
    expect(highlighted).toBe('every single')
  })
  it('works for Japanese, which wraps without spaces', () => {
    const m = parseMarks('毎日の**お金**をひと目で確認')
    const lines = wrapText(measure, m.text, 10, 800, 20)
    const hl = lineRuns(lines, m).flat().filter((r) => r.highlight).map((r) => r.text).join('')
    expect(hl).toBe('お金')
  })
  it('returns one plain run when nothing is highlighted', () => {
    expect(lineRuns(['Hello there'], parseMarks('Hello there'))).toEqual([[{ text: 'Hello there', highlight: false }]])
  })
})

describe('toggleMarks (⌘B)', () => {
  it('wraps the selection, keeping spaces outside', () => {
    const v = 'Track every naira'
    expect(toggleMarks(v, 5, 12)).toEqual({ value: 'Track **every** naira', start: 8, end: 13 })
  })
  it('unwraps an already highlighted selection', () => {
    expect(toggleMarks('Track **every** naira', 8, 13).value).toBe('Track every naira')
    expect(toggleMarks('Track **every** naira', 6, 15).value).toBe('Track every naira')
  })
  it('does nothing without a selection', () => {
    expect(toggleMarks('abc', 1, 1).value).toBe('abc')
  })
})
