import { hasMarks, stripMarks } from './highlight'
import { computeLayout, frameGeometry } from './layout'
import { captionFor, localeLabel, missingFields, primaryLocale } from './locales'
import { STORE_SIZES, type StoreSize } from './sizes'
import { SYSTEM_TEXT_STYLE, type TextStyle } from './fonts'
import { layoutCaption, type Measure } from './text'
import type { Panorama, Project, Slide } from './types'

export interface Issue {
  /** error: the store will reject the upload. warning: it uploads, but probably isn't what you want. */
  level: 'error' | 'warning'
  text: string
  /** 0-based slide index, when the issue is about one slide. */
  slide?: number
}

/** Store limits on screenshots per device size. */
export const LIMITS = {
  appleMax: 10,
  googleMin: 2,
  googleMax: 8,
  /** Google needs at least this many (at 1080px or more) for promotion in recommendations. */
  googlePromoMin: 4,
} as const

/** Screenshots enlarged more than this look soft. */
export const MAX_UPSCALE = 1.5
/** WCAG AA contrast for large text. */
export const MIN_CONTRAST = 3

const list = (nums: number[]) => {
  const s = nums.map((n) => n + 1)
  return s.length === 1 ? `Slide ${s[0]}` : `Slides ${s.slice(0, -1).join(', ')} and ${s[s.length - 1]}`
}

function luminance(hex: string): number | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const n = parseInt(m[1], 16)
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
}

/** WCAG contrast ratio between two #rrggbb colours (1 to 21), or null if either is unreadable. */
export function contrastRatio(a: string, b: string): number | null {
  const la = luminance(a)
  const lb = luminance(b)
  if (la === null || lb === null) return null
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/** Lowest text contrast against the slide's background, or null when it can't be known (image backgrounds). */
export function slideContrast(slide: Slide, panorama?: Panorama): number | null {
  const bg = slide.background
  if (bg.kind === 'image' && bg.imageId) return null
  if (bg.kind === 'panorama' && (!panorama || (panorama.kind === 'image' && panorama.imageId))) return null
  const colors =
    bg.kind === 'panorama' && panorama
      ? [panorama.from, panorama.via, panorama.to]
      : bg.kind === 'gradient'
        ? [bg.from, bg.to]
        : [bg.color]
  // Highlighted words must be readable too.
  const inks = [slide.textColor, ...(hasMarks(slide.title) || hasMarks(slide.subtitle) ? [slide.highlightColor] : [])]
  const ratios = inks
    .flatMap((ink) => colors.map((c) => contrastRatio(ink, c)))
    .filter((r): r is number => r !== null)
  return ratios.length ? Math.min(...ratios) : null
}

/** True when the caption can't be fitted inside its box, even at the smallest font size. */
export function captionOverflows(
  measure: Measure,
  title: string,
  subtitle: string,
  slide: Slide,
  size: StoreSize,
  style: Pick<TextStyle, 'titleWeight' | 'subtitleWeight'> = SYSTEM_TEXT_STYLE,
): boolean {
  const layout = computeLayout(size.width, size.height, slide.layout, slide.frame, size.canvas)
  const box = layout.caption
  const weights = { title: style.titleWeight, subtitle: style.subtitleWeight }
  const cap = layoutCaption(measure, stripMarks(title), stripMarks(subtitle), box, layout.unit, layout.captionAlign, weights)
  const tolerance = 0.5
  const widest = (lines: string[], fontSize: number, weight: number) =>
    Math.max(0, ...lines.map((l) => measure(l, fontSize, weight)))
  return (
    cap.title.lines.length > 3 ||
    cap.subtitle.lines.length > 3 ||
    widest(cap.title.lines, cap.title.fontSize, weights.title) > box.w + tolerance ||
    widest(cap.subtitle.lines, cap.subtitle.fontSize, weights.subtitle) > box.w + tolerance ||
    cap.title.height + cap.gap + cap.subtitle.height > box.h + tolerance
  )
}

/** How much the screenshot is enlarged to fill the device screen (1 = pixel for pixel). */
export function screenshotUpscale(slide: Slide, size: StoreSize, imageW: number, imageH: number, screen: 0 | 1 = 0): number {
  const layout = computeLayout(size.width, size.height, slide.layout, slide.frame, size.canvas)
  let worst = 0
  for (const d of layout.devices) {
    if (d.screen !== screen) continue
    const s = frameGeometry(layout.frame, d.w, d.h).screen
    worst = Math.max(worst, Math.max(s.w / imageW, s.h / imageH))
  }
  return worst
}

export interface CheckInput {
  project: Project
  sizes: StoreSize[]
  /** Measures text in the project's caption font. */
  measure: Measure
  /** Caption weights; defaults to the system style. */
  style?: Pick<TextStyle, 'titleWeight' | 'subtitleWeight'>
  /** Pixel size of a stored image, if it has loaded. */
  imageSize: (id: string) => { w: number; h: number } | undefined
}

/** Everything worth knowing before uploading, errors first. */
export function checkProject({ project, sizes, measure, imageSize, style }: CheckInput): Issue[] {
  const issues: Issue[] = []
  const { slides } = project
  const n = slides.length
  const primary = primaryLocale(project)

  if (!sizes.length) issues.push({ level: 'error', text: 'Pick at least one size to export.' })
  if (!n) issues.push({ level: 'error', text: 'Add at least one slide.' })
  if (!sizes.length || !n) return issues

  const apple = sizes.some((s) => s.store === 'apple')
  const google = sizes.some((s) => s.store === 'google')
  if (apple && n > LIMITS.appleMax) {
    issues.push({
      level: 'error',
      text: `App Store Connect accepts at most ${LIMITS.appleMax} screenshots per size; you have ${n}. Remove ${n - LIMITS.appleMax}.`,
    })
  }
  if (google && n < LIMITS.googleMin) {
    issues.push({ level: 'error', text: `Google Play needs at least ${LIMITS.googleMin} phone screenshots; you have ${n}.` })
  } else if (google && n > LIMITS.googleMax) {
    issues.push({
      level: 'error',
      text: `Google Play accepts at most ${LIMITS.googleMax} phone screenshots; you have ${n}. Remove ${n - LIMITS.googleMax}.`,
    })
  } else if (google && n < LIMITS.googlePromoMin) {
    issues.push({
      level: 'warning',
      text: `Google Play needs at least ${LIMITS.googlePromoMin} screenshots for your app to be eligible for promotion in recommendations; you have ${n}.`,
    })
  }

  if (apple && !sizes.some((s) => s.required)) {
    const req = STORE_SIZES.find((s) => s.store === 'apple' && s.required && s.defaultOn)
    issues.push({
      level: 'error',
      text: `App Store Connect requires at least one ${req ? `${req.label} (${req.width}×${req.height})` : 'required iPhone size'} screenshot. Tick it under App Store.`,
    })
  }

  const noShot = slides.flatMap((s, i) => (s.screenshotId ? [] : [i]))
  if (noShot.length) issues.push({ level: 'warning', text: `${list(noShot)} ${noShot.length === 1 ? 'has' : 'have'} no screenshot; the placeholder will be exported.` })

  const noBgImage = slides.flatMap((s, i) =>
    (s.background.kind === 'image' && !s.background.imageId) ||
    (s.background.kind === 'panorama' && project.panorama.kind === 'image' && !project.panorama.imageId)
      ? [i]
      : [],
  )
  if (noBgImage.length) issues.push({ level: 'warning', text: `${list(noBgImage)}: background image not chosen; the fallback colour is used.` })

  const noTitle = slides.flatMap((s, i) => (s.title.trim() ? [] : [i]))
  if (noTitle.length) issues.push({ level: 'warning', text: `${list(noTitle)} ${noTitle.length === 1 ? 'has' : 'have'} no title.` })

  for (const locale of project.locales.slice(1)) {
    const missing = slides.flatMap((s, i) => (missingFields(s, locale, primary).length ? [i] : []))
    if (missing.length) {
      issues.push({
        level: 'warning',
        text: `${localeLabel(locale)}: ${list(missing).toLowerCase()} ${missing.length === 1 ? 'is' : 'are'} not fully translated; ${localeLabel(primary)} text is used instead.`,
      })
    }
  }

  slides.forEach((s, i) => {
    const tooLong: string[] = []
    for (const locale of project.locales) {
      const cap = captionFor(s, locale, primary)
      const bad = sizes.filter((size) => captionOverflows(measure, cap.title, cap.subtitle, s, size, style))
      if (bad.length) tooLong.push(`${localeLabel(locale)} (${bad.map((b) => b.label).join(', ')})`)
    }
    if (tooLong.length) {
      issues.push({ level: 'warning', slide: i, text: `Slide ${i + 1}: caption too long to fit in ${tooLong.join('; ')}. Shorten it or add a line break.` })
    }

    const shots: [string | null, 0 | 1][] = [[s.screenshotId, 0]]
    if (s.layout === 'two-devices') shots.push([s.secondaryScreenshotId ?? s.screenshotId, 1])
    for (const [id, screen] of shots) {
      const dim = id ? imageSize(id) : undefined
      if (!dim) continue
      let worst = { scale: 0, size: sizes[0] }
      for (const size of sizes) {
        const scale = screenshotUpscale(s, size, dim.w, dim.h, screen)
        if (scale > worst.scale) worst = { scale, size }
      }
      if (worst.scale > MAX_UPSCALE) {
        issues.push({
          level: 'warning',
          slide: i,
          text: `Slide ${i + 1}: ${screen === 1 ? 'second ' : ''}screenshot is ${dim.w}×${dim.h} and is enlarged to ${Math.round(worst.scale * 100)}% at ${worst.size.label}, so it may look blurry. Use a full-resolution screenshot.`,
        })
      }
    }

    const ratio = slideContrast(s, project.panorama)
    if (ratio !== null && ratio < MIN_CONTRAST) {
      issues.push({
        level: 'warning',
        slide: i,
        text: `Slide ${i + 1}: caption contrast is ${ratio.toFixed(1)}:1 against the background, which is hard to read in a small store thumbnail. Aim for ${MIN_CONTRAST}:1 or more.`,
      })
    }
  })

  return issues.sort((a, b) => (a.level === b.level ? 0 : a.level === 'error' ? -1 : 1))
}
