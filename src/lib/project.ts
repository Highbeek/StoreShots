import { CUSTOM_FONT_ID, DEFAULT_FONT_ID, isKnownFont, LEGACY_FONT_ID } from './fonts'
import { DEFAULT_LOCALE, isKnownLocale } from './locales'
import { DEFAULT_EXPORT_SIZE_IDS, STORE_SIZES } from './sizes'
import type { Background, FontChoice, Panorama, Project, Slide } from './types'

/** Kept from the app's earlier name (Store Screenshot Framer) so existing saved projects still load. */
export const STORAGE_KEY = 'store-screenshot-framer:project:v1'

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

export const defaultBackground = (): Background => ({
  kind: 'gradient',
  color: '#4f46e5',
  from: '#4f46e5',
  to: '#9333ea',
  angle: 160,
  imageId: null,
  dim: 0.2,
})

export const defaultPanorama = (): Panorama => ({
  kind: 'gradient',
  from: '#1e3a8a',
  via: '#7c3aed',
  to: '#db2777',
  angle: 100,
  imageId: null,
  dim: 0.2,
})

export const DEFAULT_HIGHLIGHT = '#fde047'

export function newSlide(partial: Partial<Slide> = {}): Slide {
  return {
    id: uid(),
    title: 'Your headline here',
    subtitle: '',
    textColor: '#ffffff',
    highlightColor: DEFAULT_HIGHLIGHT,
    background: defaultBackground(),
    frame: 'iphone',
    frameStyle: 'dark',
    layout: 'caption-top',
    screenshotId: null,
    secondaryScreenshotId: null,
    translations: {},
    ...partial,
  }
}

export function emptyProject(): Project {
  return {
    version: 1,
    name: 'Untitled project',
    slides: [],
    exportSizeIds: [...DEFAULT_EXPORT_SIZE_IDS],
    previewSizeId: STORE_SIZES[0].id,
    locales: [DEFAULT_LOCALE],
    activeLocale: DEFAULT_LOCALE,
    font: { id: DEFAULT_FONT_ID, customId: null, customName: '' },
    panorama: defaultPanorama(),
  }
}

const isStr = (v: unknown): v is string => typeof v === 'string'
const oneOf = <T extends string>(v: unknown, opts: readonly T[], fallback: T): T =>
  opts.includes(v as T) ? (v as T) : fallback

/** Fills in defaults and drops anything unknown, so old or hand-edited data can't crash the app. */
export function normalizeProject(raw: unknown): Project {
  const base = emptyProject()
  if (!raw || typeof raw !== 'object') return base
  const r = raw as Record<string, unknown>
  const knownSizes = new Set(STORE_SIZES.map((s) => s.id))
  const localeList = Array.isArray(r.locales)
    ? r.locales.filter((c): c is string => isStr(c) && isKnownLocale(c))
    : []
  const locales = [...new Set(localeList)]
  if (!locales.length) locales.push(DEFAULT_LOCALE)
  const slides = Array.isArray(r.slides) ? r.slides.map((s) => normalizeSlide(s, locales)) : []
  const exportSizeIds = Array.isArray(r.exportSizeIds)
    ? r.exportSizeIds.filter((id): id is string => isStr(id) && knownSizes.has(id))
    : base.exportSizeIds
  return {
    version: 1,
    name: isStr(r.name) ? r.name : base.name,
    slides,
    exportSizeIds,
    previewSizeId: isStr(r.previewSizeId) && knownSizes.has(r.previewSizeId) ? r.previewSizeId : base.previewSizeId,
    locales,
    activeLocale: isStr(r.activeLocale) && locales.includes(r.activeLocale) ? r.activeLocale : locales[0],
    font: normalizeFont(r.font),
    panorama: normalizePanorama(r.panorama),
  }
}

function normalizeSlide(raw: unknown, locales: string[]): Slide {
  const d = newSlide()
  if (!raw || typeof raw !== 'object') return d
  const r = raw as Record<string, unknown>
  const bg = (r.background && typeof r.background === 'object' ? r.background : {}) as Record<string, unknown>
  const db = d.background
  return {
    id: isStr(r.id) ? r.id : d.id,
    title: isStr(r.title) ? r.title : d.title,
    subtitle: isStr(r.subtitle) ? r.subtitle : '',
    textColor: isStr(r.textColor) ? r.textColor : d.textColor,
    highlightColor: isStr(r.highlightColor) ? r.highlightColor : d.highlightColor,
    background: {
      kind: oneOf(bg.kind, ['solid', 'gradient', 'image', 'panorama'] as const, db.kind),
      color: isStr(bg.color) ? bg.color : db.color,
      from: isStr(bg.from) ? bg.from : db.from,
      to: isStr(bg.to) ? bg.to : db.to,
      angle: typeof bg.angle === 'number' ? bg.angle : db.angle,
      imageId: isStr(bg.imageId) ? bg.imageId : null,
      dim: typeof bg.dim === 'number' ? Math.min(0.8, Math.max(0, bg.dim)) : db.dim,
    },
    frame: oneOf(r.frame, ['iphone', 'android', 'none'] as const, d.frame),
    frameStyle: oneOf(r.frameStyle, ['dark', 'light'] as const, d.frameStyle),
    layout: oneOf(r.layout, ['caption-top', 'caption-bottom', 'tilted', 'two-devices'] as const, d.layout),
    screenshotId: isStr(r.screenshotId) ? r.screenshotId : null,
    secondaryScreenshotId: isStr(r.secondaryScreenshotId) ? r.secondaryScreenshotId : null,
    translations: normalizeTranslations(r.translations, locales),
  }
}

function normalizePanorama(raw: unknown): Panorama {
  const d = defaultPanorama()
  if (!raw || typeof raw !== 'object') return d
  const r = raw as Record<string, unknown>
  return {
    kind: oneOf(r.kind, ['gradient', 'image'] as const, d.kind),
    from: isStr(r.from) ? r.from : d.from,
    via: isStr(r.via) ? r.via : d.via,
    to: isStr(r.to) ? r.to : d.to,
    angle: typeof r.angle === 'number' ? r.angle : d.angle,
    imageId: isStr(r.imageId) ? r.imageId : null,
    dim: typeof r.dim === 'number' ? Math.min(0.8, Math.max(0, r.dim)) : d.dim,
  }
}

/** Projects saved before fonts existed get the system font, so they look exactly as before. */
function normalizeFont(raw: unknown): FontChoice {
  const legacy: FontChoice = { id: LEGACY_FONT_ID, customId: null, customName: '' }
  if (!raw || typeof raw !== 'object') return legacy
  const { id, customId, customName } = raw as Record<string, unknown>
  // An uploaded font is kept even while a bundled one is selected, so it can be picked again.
  const upload = isStr(customId) ? { customId, customName: isStr(customName) ? customName : '' } : { customId: null, customName: '' }
  if (!isStr(id) || !isKnownFont(id) || (id === CUSTOM_FONT_ID && !upload.customId)) return { ...legacy, ...upload }
  return { id, ...upload }
}

/** Keeps translations for the project's non-main languages only. */
function normalizeTranslations(raw: unknown, locales: string[]): Slide['translations'] {
  const out: Slide['translations'] = {}
  if (!raw || typeof raw !== 'object') return out
  for (const code of locales.slice(1)) {
    const t = (raw as Record<string, unknown>)[code]
    if (!t || typeof t !== 'object') continue
    const { title, subtitle } = t as Record<string, unknown>
    out[code] = { title: isStr(title) ? title : '', subtitle: isStr(subtitle) ? subtitle : '' }
  }
  return out
}

export function loadProject(storage: Pick<Storage, 'getItem'> = localStorage): Project | null {
  try {
    const raw = storage.getItem(STORAGE_KEY)
    return raw ? normalizeProject(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

export function saveProject(project: Project, storage: Pick<Storage, 'setItem'> = localStorage): boolean {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(project))
    return true
  } catch {
    return false
  }
}

/** Every stored blob a project needs: its images plus an uploaded font. Anything else can be deleted. */
export function referencedBlobIds(project: Project): Set<string> {
  const ids = referencedImageIds(project)
  if (project.font.customId) ids.add(project.font.customId)
  return ids
}

/** Every image id a project references. */
export function referencedImageIds(project: Project): Set<string> {
  const ids = new Set<string>()
  for (const s of project.slides) {
    if (s.screenshotId) ids.add(s.screenshotId)
    if (s.secondaryScreenshotId) ids.add(s.secondaryScreenshotId)
    if (s.background.imageId) ids.add(s.background.imageId)
  }
  if (project.panorama.imageId) ids.add(project.panorama.imageId)
  return ids
}

export function slugify(text: string, max = 40): string {
  const slug = text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max)
    .replace(/-+$/g, '')
  return slug || 'slide'
}

/** File path of one exported slide inside the ZIP, e.g. "app-store/iphone-6.9in_1320x2868/01-track-spending.png". */
export function exportPath(folder: string, index: number, title: string): string {
  return `${folder}/${String(index + 1).padStart(2, '0')}-${slugify(title)}.png`
}
