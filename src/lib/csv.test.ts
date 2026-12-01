import { describe, expect, it } from 'vitest'
import { captionsToCsv, importCaptionsCsv, parseCsv, toCsv } from './csv'
import { emptyProject, newSlide } from './project'

describe('CSV', () => {
  it('round-trips quotes, commas, line breaks and non-Latin text', () => {
    const rows = [
      ['a', 'b,c', 'say "hi"'],
      ['line\nbreak', '日本語', ''],
    ]
    expect(parseCsv(toCsv(rows))).toEqual(rows)
  })

  it('accepts LF endings, a BOM and a missing final newline', () => {
    expect(parseCsv('﻿a,b\nc,d')).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ])
  })
})

const project = () => ({
  ...emptyProject(),
  locales: ['en-US', 'de-DE'],
  slides: [
    newSlide({ id: 's1', title: 'Send money', subtitle: 'Fast, free' }),
    newSlide({ id: 's2', title: 'Save', subtitle: '', translations: { 'de-DE': { title: 'Sparen', subtitle: '' } } }),
  ],
})

describe('captions CSV', () => {
  it('exports one row per slide and field, one column per language', () => {
    const rows = parseCsv(captionsToCsv(project()))
    expect(rows).toEqual([
      ['id', 'slide', 'field', 'en-US', 'de-DE'],
      ['s1', '1', 'title', 'Send money', ''],
      ['s1', '1', 'subtitle', 'Fast, free', ''],
      ['s2', '2', 'title', 'Save', 'Sparen'],
      ['s2', '2', 'subtitle', '', ''],
    ])
  })

  it('imports translations, matches by id, adds new languages and skips empty cells', () => {
    const csv = toCsv([
      ['id', 'slide', 'field', 'en-US', 'de-DE', 'ja-JP', 'klingon'],
      ['s2', '9', 'title', '', '', '節約'],
      ['s1', '1', 'title', 'Send cash', 'Geld senden', ''],
      ['', '1', 'subtitle', '', 'Schnell, gratis', ''],
      ['s1', '1', 'colour', 'x', '', ''],
      ['nope', '7', 'title', 'x', '', ''],
    ])
    const r = importCaptionsCsv(project(), csv)
    const [s1, s2] = r.project.slides
    expect(r.addedLocales).toEqual(['ja-JP'])
    expect(r.project.locales).toEqual(['en-US', 'de-DE', 'ja-JP'])
    expect(s1.title).toBe('Send cash')
    expect(s1.translations['de-DE']).toEqual({ title: 'Geld senden', subtitle: 'Schnell, gratis' })
    expect(s2.title).toBe('Save') // empty cell left it alone
    expect(s2.translations['de-DE'].title).toBe('Sparen')
    expect(s2.translations['ja-JP'].title).toBe('節約')
    expect(r.updated).toBe(4)
    expect(r.warnings).toHaveLength(3) // klingon column, unknown field, unknown slide
  })

  it('does not mutate the original project', () => {
    const p = project()
    importCaptionsCsv(p, toCsv([['id', 'field', 'de-DE'], ['s1', 'title', 'Geld']]))
    expect(p.slides[0].translations).toEqual({})
  })

  it('rejects files without the expected columns', () => {
    expect(() => importCaptionsCsv(project(), 'foo,bar\n1,2')).toThrow(/header/)
    expect(() => importCaptionsCsv(project(), '')).toThrow(/empty/)
  })
})
