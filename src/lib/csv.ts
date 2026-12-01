import { isKnownLocale, primaryLocale } from './locales'
import type { Project, Slide } from './types'

/** RFC 4180 field quoting. */
function quote(field: string): string {
  return /[",\r\n]/.test(field) ? `"${field.replace(/"/g, '""')}"` : field
}

export function toCsv(rows: string[][]): string {
  return rows.map((r) => r.map(quote).join(',')).join('\r\n') + '\r\n'
}

/** Parses RFC 4180 CSV (quoted fields, "" escapes, CRLF or LF, optional UTF-8 BOM). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0
  for (; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((r) => r.some((f) => f.trim()))
}

const FIELDS = ['title', 'subtitle'] as const

/**
 * One row per slide and caption field, one column per language:
 * `id, slide, field, en-US, fr-FR, …`. The id lets an import find slides even after reordering.
 */
export function captionsToCsv(project: Project): string {
  const primary = primaryLocale(project)
  const rows: string[][] = [['id', 'slide', 'field', ...project.locales]]
  project.slides.forEach((s, i) => {
    for (const field of FIELDS) {
      rows.push([
        s.id,
        String(i + 1),
        field,
        ...project.locales.map((l) => (l === primary ? s[field] : (s.translations[l]?.[field] ?? ''))),
      ])
    }
  })
  return '﻿' + toCsv(rows) // BOM so Excel opens it as UTF-8
}

export interface CsvImportResult {
  project: Project
  /** Cells written. */
  updated: number
  /** Languages added to the project because the file had a column for them. */
  addedLocales: string[]
  /** Problems worth telling the user about. */
  warnings: string[]
}

/**
 * Applies a captions CSV to the project. Slides are matched by id, then by slide number.
 * Empty cells leave the existing text alone. Known language columns that the project doesn't
 * have yet are added.
 */
export function importCaptionsCsv(project: Project, text: string): CsvImportResult {
  const rows = parseCsv(text)
  const warnings: string[] = []
  if (!rows.length) throw new Error('The file is empty.')
  const header = rows[0].map((h) => h.trim())
  const col = (name: string) => header.findIndex((h) => h.toLowerCase() === name)
  const idCol = col('id')
  const slideCol = col('slide')
  const fieldCol = col('field')
  if (fieldCol < 0 || (idCol < 0 && slideCol < 0)) {
    throw new Error('Expected a header row with "field" and "id" or "slide" columns. Download a CSV first to see the format.')
  }

  const localeCols: { code: string; index: number }[] = []
  header.forEach((h, index) => {
    if (index === idCol || index === slideCol || index === fieldCol || !h) return
    if (isKnownLocale(h)) localeCols.push({ code: h, index })
    else warnings.push(`Skipped column "${h}": not a supported language code.`)
  })
  const addedLocales = localeCols.map((c) => c.code).filter((c) => !project.locales.includes(c))
  const locales = [...project.locales, ...addedLocales]
  const primary = locales[0]

  const slides: Slide[] = project.slides.map((s) => ({ ...s, translations: { ...s.translations } }))
  const byId = new Map(slides.map((s) => [s.id, s]))
  let updated = 0
  for (const [r, row] of rows.slice(1).entries()) {
    const line = r + 2
    const field = row[fieldCol]?.trim().toLowerCase()
    if (field !== 'title' && field !== 'subtitle') {
      warnings.push(`Line ${line}: unknown field "${row[fieldCol] ?? ''}".`)
      continue
    }
    const n = slideCol >= 0 ? Number(row[slideCol]) : NaN
    const slide = (idCol >= 0 ? byId.get(row[idCol]?.trim()) : undefined) ?? (Number.isInteger(n) ? slides[n - 1] : undefined)
    if (!slide) {
      warnings.push(`Line ${line}: no matching slide.`)
      continue
    }
    for (const { code, index } of localeCols) {
      const value = row[index] ?? ''
      if (!value.trim()) continue
      if (code === primary) {
        if (slide[field] !== value) updated++
        slide[field] = value
      } else {
        const prev = slide.translations[code] ?? { title: '', subtitle: '' }
        if (prev[field] !== value) updated++
        slide.translations[code] = { ...prev, [field]: value }
      }
    }
  }
  return { project: { ...project, locales, slides }, updated, addedLocales, warnings }
}
