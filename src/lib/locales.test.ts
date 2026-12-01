import { describe, expect, it } from 'vitest'
import {
  addLocale,
  captionFor,
  localeFolder,
  makeMainLocale,
  missingFields,
  removeLocale,
  setCaptionField,
} from './locales'
import { emptyProject, newSlide, normalizeProject } from './project'

const project = () => ({
  ...emptyProject(),
  locales: ['en-US', 'de-DE', 'ja-JP'],
  slides: [
    newSlide({
      title: 'Send money',
      subtitle: 'Instantly',
      translations: { 'de-DE': { title: 'Geld senden', subtitle: '' } },
    }),
  ],
})

describe('captions per language', () => {
  it('uses the translation, falling back per field to the main language', () => {
    const s = project().slides[0]
    expect(captionFor(s, 'en-US', 'en-US')).toEqual({ title: 'Send money', subtitle: 'Instantly' })
    expect(captionFor(s, 'de-DE', 'en-US')).toEqual({ title: 'Geld senden', subtitle: 'Instantly' })
    expect(captionFor(s, 'ja-JP', 'en-US')).toEqual({ title: 'Send money', subtitle: 'Instantly' })
  })

  it('lists untranslated fields', () => {
    const s = project().slides[0]
    expect(missingFields(s, 'de-DE', 'en-US')).toEqual(['subtitle'])
    expect(missingFields(s, 'ja-JP', 'en-US')).toEqual(['title', 'subtitle'])
    expect(missingFields(s, 'en-US', 'en-US')).toEqual([])
  })

  it('writes the main language to title/subtitle and others to translations', () => {
    const s = project().slides[0]
    expect(setCaptionField(s, 'en-US', 'en-US', 'title', 'Pay')).toEqual({ title: 'Pay' })
    const patch = setCaptionField(s, 'ja-JP', 'en-US', 'title', '送金')
    expect(patch.translations?.['ja-JP']).toEqual({ title: '送金', subtitle: '' })
    expect(patch.translations?.['de-DE']).toEqual(s.translations['de-DE'])
  })

  it('inserts the language after the store folder', () => {
    expect(localeFolder('app-store/iphone-6.9in_1320x2868', 'de-DE')).toBe('app-store/de-DE/iphone-6.9in_1320x2868')
  })
})

describe('managing languages', () => {
  it('adds known languages once and selects them', () => {
    const p = addLocale(emptyProject(), 'fr-FR')
    expect(p.locales).toEqual(['en-US', 'fr-FR'])
    expect(p.activeLocale).toBe('fr-FR')
    expect(addLocale(p, 'fr-FR')).toBe(p)
    expect(addLocale(p, 'xx-YY')).toBe(p)
  })

  it('removes a language and its translations, but never the main one', () => {
    const p = { ...project(), activeLocale: 'de-DE' }
    const r = removeLocale(p, 'de-DE')
    expect(r.locales).toEqual(['en-US', 'ja-JP'])
    expect(r.activeLocale).toBe('en-US')
    expect(r.slides[0].translations).toEqual({})
    expect(removeLocale(p, 'en-US')).toBe(p)
  })

  it('swaps the main language without losing text', () => {
    const r = makeMainLocale(project(), 'de-DE')
    expect(r.locales).toEqual(['de-DE', 'en-US', 'ja-JP'])
    const s = r.slides[0]
    // German title promoted; German had no subtitle, so the text that already showed stays.
    expect(s.title).toBe('Geld senden')
    expect(s.subtitle).toBe('Instantly')
    expect(s.translations['en-US']).toEqual({ title: 'Send money', subtitle: 'Instantly' })
    expect(s.translations['de-DE']).toBeUndefined()
  })
})

describe('normalizing languages', () => {
  it('defaults old projects to English and drops unknown or stray data', () => {
    const p = normalizeProject({ slides: [{ title: 'x' }] })
    expect(p.locales).toEqual(['en-US'])
    expect(p.activeLocale).toBe('en-US')
    expect(p.slides[0].translations).toEqual({})

    const q = normalizeProject({
      locales: ['fr-FR', 'zz', 'fr-FR', 'de-DE'],
      activeLocale: 'it-IT',
      slides: [{ translations: { 'de-DE': { title: 'Hallo', subtitle: 3 }, 'it-IT': { title: 'Ciao' }, 'fr-FR': { title: 'main' } } }],
    })
    expect(q.locales).toEqual(['fr-FR', 'de-DE'])
    expect(q.activeLocale).toBe('fr-FR')
    // Only non-main languages of the project are kept.
    expect(q.slides[0].translations).toEqual({ 'de-DE': { title: 'Hallo', subtitle: '' } })
  })
})
