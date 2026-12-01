import { describe, expect, it } from 'vitest'
import { captionOverflows } from './checks'
import { customFamily, FALLBACK_STACK, FONTS, resolveFont, stackFor, textStyle } from './fonts'
import { emptyProject, newSlide, normalizeProject, referencedBlobIds } from './project'
import { getSize } from './sizes'
import { layoutCaption, type Measure } from './text'

describe('font choices', () => {
  it('puts the chosen family first and keeps fallbacks for other scripts', () => {
    const s = textStyle({ id: 'inter', customId: null, customName: '' })
    expect(s.stack).toBe(`"Inter Variable", ${FALLBACK_STACK}`)
    expect(s.stack).toMatch(/Hiragino Sans/) // Japanese still renders
    expect(s).toMatchObject({ titleWeight: 800, subtitleWeight: 500 })
  })

  it('uses the system stack for "system" and unknown ids', () => {
    expect(textStyle({ id: 'system', customId: null, customName: '' }).stack).toBe(FALLBACK_STACK)
    expect(resolveFont({ id: 'comic-sans', customId: null, customName: '' }).id).toBe('system')
  })

  it('resolves an uploaded font to its registered family', () => {
    const f = resolveFont({ id: 'custom', customId: 'abc', customName: 'Brand Sans' })
    expect(f).toMatchObject({ family: customFamily('abc'), label: 'Brand Sans', kind: 'custom' })
    expect(stackFor(f)).toMatch(/^"SSF Custom abc", /)
    // Custom without a file falls back safely.
    expect(resolveFont({ id: 'custom', customId: null, customName: '' }).id).toBe('system')
  })

  it('bundled fonts have sensible weights and unique ids', () => {
    expect(new Set(FONTS.map((f) => f.id)).size).toBe(FONTS.length)
    for (const f of FONTS) {
      expect(f.titleWeight).toBeGreaterThan(f.subtitleWeight)
      expect(f.titleWeight).toBeLessThanOrEqual(900)
    }
  })
})

describe('font persistence', () => {
  it('new projects get Inter; old saved projects keep the system font', () => {
    expect(emptyProject().font.id).toBe('inter')
    expect(normalizeProject({ slides: [] }).font).toEqual({ id: 'system', customId: null, customName: '' })
  })

  it('keeps an uploaded font while a bundled one is selected', () => {
    const p = normalizeProject({ font: { id: 'outfit', customId: 'f1', customName: 'Brand' } })
    expect(p.font).toEqual({ id: 'outfit', customId: 'f1', customName: 'Brand' })
    expect(referencedBlobIds({ ...p, slides: [newSlide({ screenshotId: 'img' })] })).toEqual(new Set(['img', 'f1']))
  })

  it('rejects broken font data', () => {
    expect(normalizeProject({ font: { id: 'custom' } }).font.id).toBe('system')
    expect(normalizeProject({ font: { id: 42 } }).font.id).toBe('system')
    expect(normalizeProject({ font: 'inter' }).font.id).toBe('system')
  })
})

describe('caption weights', () => {
  // Heavier text is wider: 0.5em per char at 800, 0.4em at 400.
  const measure: Measure = (text, size, weight) => text.length * size * (weight >= 700 ? 0.5 : 0.4)
  const box = { x: 0, y: 0, w: 1000, h: 600 }

  it('measures the title in the font\'s own weight', () => {
    const title = 'Track every naira you spend'
    const heavy = layoutCaption(measure, title, '', box, 1320, 'center', { title: 800, subtitle: 500 })
    const light = layoutCaption(measure, title, '', box, 1320, 'center', { title: 400, subtitle: 300 })
    expect(light.title.fontSize).toBeGreaterThanOrEqual(heavy.title.fontSize)
    expect(light.title.lines.length).toBeLessThanOrEqual(heavy.title.lines.length)
  })

  it('passes the font weights into the overflow check', () => {
    const iphone = getSize('apple-iphone-6.9')!
    const s = newSlide()
    const long = 'Donaudampfschifffahrtsgesellschaft'
    // Fits when measured light, not when measured heavy.
    const narrow: Measure = (text, size, weight) => text.length * size * (weight >= 700 ? 0.62 : 0.3)
    expect(captionOverflows(narrow, long, '', s, iphone, { titleWeight: 800, subtitleWeight: 500 })).toBe(true)
    expect(captionOverflows(narrow, long, '', s, iphone, { titleWeight: 400, subtitleWeight: 300 })).toBe(false)
  })
})
