import { describe, expect, it } from 'vitest'
import { captionOverflows, checkProject, contrastRatio, screenshotUpscale, slideContrast, type CheckInput } from './checks'
import { emptyProject, newSlide } from './project'
import { getSize, STORE_SIZES } from './sizes'
import type { Measure } from './text'
import type { Slide } from './types'

const measure: Measure = (text, size) => text.length * size * 0.5
const iphone = getSize('apple-iphone-6.3')!
const play = getSize('google-phone')!

const slides = (n: number, partial: Partial<Slide> = {}) =>
  Array.from({ length: n }, (_, i) => newSlide({ title: `Slide ${i}`, screenshotId: `img${i}`, ...partial }))

function run(over: Partial<CheckInput> & { slides?: Slide[]; locales?: string[] } = {}) {
  const project = { ...emptyProject(), slides: over.slides ?? slides(5), locales: over.locales ?? ['en-US'] }
  return checkProject({
    project,
    sizes: over.sizes ?? [iphone, play],
    measure,
    imageSize: over.imageSize ?? (() => ({ w: 1320, h: 2868 })),
  })
}

describe('checkProject', () => {
  it('passes a clean project', () => {
    expect(run()).toEqual([])
  })

  it('needs sizes and slides', () => {
    expect(run({ sizes: [] })[0]).toMatchObject({ level: 'error', text: expect.stringMatching(/size/) })
    expect(run({ slides: [] })[0]).toMatchObject({ level: 'error', text: expect.stringMatching(/slide/) })
  })

  it('enforces store screenshot counts', () => {
    expect(run({ slides: slides(11), sizes: [iphone] }).map((i) => i.level)).toEqual(['error'])
    expect(run({ slides: slides(11), sizes: [play] }).filter((i) => i.level === 'error')).toHaveLength(1)
    expect(run({ slides: slides(1), sizes: [play] })[0].level).toBe('error')
    expect(run({ slides: slides(3), sizes: [play] })[0]).toMatchObject({ level: 'warning', text: expect.stringMatching(/promotion/) })
    expect(run({ slides: slides(3), sizes: [iphone] })).toEqual([])
  })

  it('requires the 6.3" iPhone size when exporting for the App Store', () => {
    const only69 = run({ sizes: [getSize('apple-iphone-6.9')!, play] })
    expect(only69[0]).toMatchObject({ level: 'error', text: expect.stringMatching(/iPhone 6\.3" \(1206×2622\)/) })
    expect(run({ sizes: [play] })).toEqual([])
  })

  it('puts errors first', () => {
    const issues = run({ slides: [...slides(10), newSlide({ title: '' })], sizes: [iphone, play] })
    const firstWarning = issues.findIndex((i) => i.level === 'warning')
    expect(issues.slice(0, firstWarning).every((i) => i.level === 'error')).toBe(true)
    expect(firstWarning).toBeGreaterThan(0)
  })

  it('flags missing screenshots, titles and background images', () => {
    const s = slides(4)
    s[1] = { ...s[1], screenshotId: null }
    s[2] = { ...s[2], title: ' ' }
    s[3] = { ...s[3], background: { ...s[3].background, kind: 'image', imageId: null } }
    const text = run({ slides: s }).map((i) => i.text).join('\n')
    expect(text).toMatch(/Slide 2 has no screenshot/)
    expect(text).toMatch(/Slide 3 has no title/)
    expect(text).toMatch(/Slide 4: background image/)
  })

  it('groups untranslated slides per language', () => {
    const s = slides(4)
    s[0] = { ...s[0], translations: { 'fr-FR': { title: 'Bonjour', subtitle: '' } } }
    const issues = run({ slides: s, locales: ['en-US', 'fr-FR'] })
    expect(issues).toHaveLength(1)
    expect(issues[0].text).toMatch(/^French: slides 2, 3 and 4 are not fully translated/)
  })

  it('flags captions that cannot fit, naming language and size', () => {
    const s = slides(4)
    s[2] = { ...s[2], translations: { 'de-DE': { title: 'Donaudampfschifffahrtsgesellschaftskapitänsmütze'.repeat(2), subtitle: '' } } }
    const issues = run({ slides: s, locales: ['en-US', 'de-DE'] }).filter((i) => /too long/.test(i.text))
    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({ slide: 2, text: expect.stringMatching(/Slide 3: caption too long to fit in German \(iPhone 6\.3", Play phone\)/) })
  })

  it('flags low-resolution screenshots once, at the worst size', () => {
    const issues = run({ imageSize: (id) => (id === 'img0' ? { w: 400, h: 866 } : { w: 1320, h: 2868 }) })
    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({ slide: 0, text: expect.stringMatching(/400×866 .* at iPhone 6\.3"/) })
  })

  it('flags low text contrast', () => {
    const s = slides(4)
    s[0] = { ...s[0], textColor: '#ffffff', background: { ...s[0].background, kind: 'solid', color: '#ffff00' } }
    const issues = run({ slides: s })
    expect(issues).toHaveLength(1)
    expect(issues[0].text).toMatch(/contrast/)
  })
})

describe('highlights and panorama in checks', () => {
  it('checks the highlight colour too, but only when a word is highlighted', () => {
    const base = newSlide({ textColor: '#ffffff', highlightColor: '#ffff66', background: { ...newSlide().background, kind: 'solid', color: '#000000' } })
    expect(slideContrast(base)).toBeCloseTo(21, 0)
    const light = { ...base, background: { ...base.background, color: '#fffbe0' }, textColor: '#000000' }
    expect(slideContrast(light)!).toBeGreaterThan(3)
    expect(slideContrast({ ...light, title: 'Very **bright**' })!).toBeLessThan(1.2)
  })

  it('uses the panorama colours for panorama slides', () => {
    const s = newSlide({ textColor: '#ffffff', background: { ...newSlide().background, kind: 'panorama' } })
    const pano = { ...emptyProject().panorama, from: '#000000', via: '#111111', to: '#ffffff' }
    expect(slideContrast(s, pano)).toBeCloseTo(1, 1)
    expect(slideContrast(s, { ...pano, kind: 'image', imageId: 'x' })).toBeNull()
  })

  it('ignores ** markers when checking caption length', () => {
    const size = getSize('apple-iphone-6.3')!
    const s = newSlide()
    const plain = 'Send money in seconds'
    expect(captionOverflows(measure, `**${plain}**`, '', s, size)).toBe(captionOverflows(measure, plain, '', s, size))
  })
})

describe('check helpers', () => {
  it('computes WCAG contrast', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1, 5)
    expect(contrastRatio('red', '#fff')).toBeNull()
  })

  it('measures screenshot enlargement', () => {
    const s = newSlide()
    expect(screenshotUpscale(s, iphone, 1320, 2868)).toBeLessThan(1)
    expect(screenshotUpscale(s, iphone, 330, 717)).toBeGreaterThan(2)
  })

  it('every default sample-length caption fits every size', () => {
    for (const size of STORE_SIZES) {
      for (const layout of ['caption-top', 'caption-bottom', 'tilted', 'two-devices'] as const) {
        const s = newSlide({ layout })
        expect(captionOverflows(measure, 'Send money in seconds', 'Free, instant transfers to any bank', s, size)).toBe(false)
      }
    }
  })
})
