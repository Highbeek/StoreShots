import type { Project, Slide } from './types'

export interface Locale {
  code: string
  label: string
  /** Right-to-left script. */
  rtl?: boolean
}

/**
 * Languages offered in the picker. Codes are BCP 47 tags (language-REGION), the form both
 * App Store Connect and Play Console use for most languages. Check the store's own code
 * when you upload; a few differ (for example Apple uses "zh-Hans" where Play uses "zh-CN").
 */
export const LOCALES: readonly Locale[] = [
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'fr-FR', label: 'French' },
  { code: 'de-DE', label: 'German' },
  { code: 'es-ES', label: 'Spanish (Spain)' },
  { code: 'es-MX', label: 'Spanish (Mexico)' },
  { code: 'pt-BR', label: 'Portuguese (Brazil)' },
  { code: 'pt-PT', label: 'Portuguese (Portugal)' },
  { code: 'it-IT', label: 'Italian' },
  { code: 'nl-NL', label: 'Dutch' },
  { code: 'sv-SE', label: 'Swedish' },
  { code: 'da-DK', label: 'Danish' },
  { code: 'nb-NO', label: 'Norwegian' },
  { code: 'fi-FI', label: 'Finnish' },
  { code: 'pl-PL', label: 'Polish' },
  { code: 'tr-TR', label: 'Turkish' },
  { code: 'ru-RU', label: 'Russian' },
  { code: 'uk-UA', label: 'Ukrainian' },
  { code: 'ar-SA', label: 'Arabic', rtl: true },
  { code: 'he-IL', label: 'Hebrew', rtl: true },
  { code: 'hi-IN', label: 'Hindi' },
  { code: 'id-ID', label: 'Indonesian' },
  { code: 'th-TH', label: 'Thai' },
  { code: 'vi-VN', label: 'Vietnamese' },
  { code: 'ja-JP', label: 'Japanese' },
  { code: 'ko-KR', label: 'Korean' },
  { code: 'zh-CN', label: 'Chinese (Simplified)' },
  { code: 'zh-TW', label: 'Chinese (Traditional)' },
]

export const DEFAULT_LOCALE = 'en-US'

const LOCALE_CODES = new Set(LOCALES.map((l) => l.code))
export const isKnownLocale = (code: string) => LOCALE_CODES.has(code)

export const localeLabel = (code: string) => LOCALES.find((l) => l.code === code)?.label ?? code
export const isRtl = (code: string) => LOCALES.find((l) => l.code === code)?.rtl === true

/** The first language is the main one: its text lives in slide.title / slide.subtitle. */
export const primaryLocale = (project: Pick<Project, 'locales'>) => project.locales[0] ?? DEFAULT_LOCALE

export interface Caption {
  title: string
  subtitle: string
}

/** The caption for `locale`. Empty translated fields fall back to the main language. */
export function captionFor(slide: Slide, locale: string, primary: string): Caption {
  if (locale === primary) return { title: slide.title, subtitle: slide.subtitle }
  const t = slide.translations[locale]
  return {
    title: t?.title.trim() ? t.title : slide.title,
    subtitle: t?.subtitle.trim() ? t.subtitle : slide.subtitle,
  }
}

/** The slide with its caption swapped for `locale`, ready to render. */
export function localizedSlide(slide: Slide, locale: string, primary: string): Slide {
  if (locale === primary) return slide
  return { ...slide, ...captionFor(slide, locale, primary) }
}

/** Fields that have main-language text but no translation in `locale`. */
export function missingFields(slide: Slide, locale: string, primary: string): ('title' | 'subtitle')[] {
  if (locale === primary) return []
  const t = slide.translations[locale]
  const out: ('title' | 'subtitle')[] = []
  if (slide.title.trim() && !t?.title.trim()) out.push('title')
  if (slide.subtitle.trim() && !t?.subtitle.trim()) out.push('subtitle')
  return out
}

/** Writes a caption field for `locale` and returns the slide patch. */
export function setCaptionField(
  slide: Slide,
  locale: string,
  primary: string,
  field: 'title' | 'subtitle',
  value: string,
): Partial<Slide> {
  if (locale === primary) return { [field]: value }
  const prev = slide.translations[locale] ?? { title: '', subtitle: '' }
  return { translations: { ...slide.translations, [locale]: { ...prev, [field]: value } } }
}

/** "app-store/iphone-6.9in_1320x2868" → "app-store/de-DE/iphone-6.9in_1320x2868". */
export function localeFolder(folder: string, locale: string): string {
  const [store, ...rest] = folder.split('/')
  return [store, locale, ...rest].join('/')
}

export function addLocale(project: Project, code: string): Project {
  if (project.locales.includes(code) || !isKnownLocale(code)) return project
  return { ...project, locales: [...project.locales, code], activeLocale: code }
}

/** Removes a language and its translations. The main language can't be removed. */
export function removeLocale(project: Project, code: string): Project {
  if (code === primaryLocale(project) || !project.locales.includes(code)) return project
  const locales = project.locales.filter((l) => l !== code)
  return {
    ...project,
    locales,
    activeLocale: project.activeLocale === code ? locales[0] : project.activeLocale,
    slides: project.slides.map((s) => {
      const { [code]: _dropped, ...translations } = s.translations
      return { ...s, translations }
    }),
  }
}

/**
 * Makes `code` the main language. Its text moves into title/subtitle (keeping the old text
 * where it had no translation, as it already rendered that way) and the old main language
 * becomes a translation.
 */
export function makeMainLocale(project: Project, code: string): Project {
  const old = primaryLocale(project)
  if (code === old || !project.locales.includes(code)) return project
  return {
    ...project,
    locales: [code, ...project.locales.filter((l) => l !== code)],
    slides: project.slides.map((s) => {
      const { [code]: _promoted, ...rest } = s.translations
      return {
        ...s,
        ...captionFor(s, code, old),
        translations: { ...rest, [old]: { title: s.title, subtitle: s.subtitle } },
      }
    }),
  }
}
