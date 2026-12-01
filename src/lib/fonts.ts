import type { FontChoice } from './types'

/**
 * Caption fonts. The bundled ones are self-hosted variable fonts from Fontsource
 * (imported in main.tsx), so they load from this app's own origin; nothing is fetched
 * from a font CDN. Characters a font doesn't cover (Japanese, Arabic…) fall back to
 * the system fonts in FALLBACK_STACK.
 */
export interface FontDef {
  id: string
  label: string
  /** CSS family name, or null for the system font. */
  family: string | null
  /** Weights used for the title and subtitle. Some fonts look best lighter than the default 800. */
  titleWeight: number
  subtitleWeight: number
  kind: 'sans' | 'serif' | 'system' | 'custom'
}

export const FALLBACK_STACK =
  '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, "Helvetica Neue", Arial, ' +
  '"Hiragino Sans", "PingFang SC", "Microsoft YaHei", "Noto Sans CJK JP", "Noto Sans", sans-serif'

export const FONTS: readonly FontDef[] = [
  { id: 'system', label: 'System', family: null, titleWeight: 800, subtitleWeight: 500, kind: 'system' },
  { id: 'inter', label: 'Inter', family: 'Inter Variable', titleWeight: 800, subtitleWeight: 500, kind: 'sans' },
  { id: 'plus-jakarta-sans', label: 'Plus Jakarta Sans', family: 'Plus Jakarta Sans Variable', titleWeight: 800, subtitleWeight: 500, kind: 'sans' },
  { id: 'dm-sans', label: 'DM Sans', family: 'DM Sans Variable', titleWeight: 800, subtitleWeight: 500, kind: 'sans' },
  { id: 'montserrat', label: 'Montserrat', family: 'Montserrat Variable', titleWeight: 800, subtitleWeight: 500, kind: 'sans' },
  { id: 'outfit', label: 'Outfit', family: 'Outfit Variable', titleWeight: 700, subtitleWeight: 400, kind: 'sans' },
  { id: 'nunito', label: 'Nunito', family: 'Nunito Variable', titleWeight: 850, subtitleWeight: 600, kind: 'sans' },
  { id: 'space-grotesk', label: 'Space Grotesk', family: 'Space Grotesk Variable', titleWeight: 700, subtitleWeight: 500, kind: 'sans' },
  { id: 'playfair-display', label: 'Playfair Display', family: 'Playfair Display Variable', titleWeight: 800, subtitleWeight: 500, kind: 'serif' },
]

export const DEFAULT_FONT_ID = 'inter'
/** Projects saved before fonts existed keep the look they had. */
export const LEGACY_FONT_ID = 'system'
export const CUSTOM_FONT_ID = 'custom'

export const isKnownFont = (id: string) => id === CUSTOM_FONT_ID || FONTS.some((f) => f.id === id)

/** CSS family name an uploaded font is registered under. */
export const customFamily = (blobId: string) => `SSF Custom ${blobId}`

/** Accepted upload types and size. */
export const FONT_FILE_ACCEPT = '.ttf,.otf,.woff,.woff2'
export const FONT_FILE_RE = /\.(ttf|otf|woff2?)$/i
export const MAX_FONT_BYTES = 15 * 1024 * 1024

/** Everything the renderer needs to set text. */
export interface TextStyle {
  /** Full CSS font-family list, with fallbacks. */
  stack: string
  titleWeight: number
  subtitleWeight: number
}

export function resolveFont(choice: FontChoice): FontDef {
  if (choice.id === CUSTOM_FONT_ID && choice.customId) {
    return {
      id: CUSTOM_FONT_ID,
      label: choice.customName || 'Custom font',
      family: customFamily(choice.customId),
      titleWeight: 700,
      subtitleWeight: 400,
      kind: 'custom',
    }
  }
  return FONTS.find((f) => f.id === choice.id) ?? FONTS.find((f) => f.id === LEGACY_FONT_ID)!
}

export const stackFor = (def: Pick<FontDef, 'family'>) =>
  def.family ? `"${def.family}", ${FALLBACK_STACK}` : FALLBACK_STACK

export function textStyle(choice: FontChoice): TextStyle {
  const def = resolveFont(choice)
  return { stack: stackFor(def), titleWeight: def.titleWeight, subtitleWeight: def.subtitleWeight }
}

export const SYSTEM_TEXT_STYLE: TextStyle = { stack: FALLBACK_STACK, titleWeight: 800, subtitleWeight: 500 }

/** CSS font shorthand strings that must be loaded before `text` can be drawn in this style. */
export function fontSpecs(style: TextStyle): string[] {
  return [`${style.titleWeight} 40px ${style.stack}`, `${style.subtitleWeight} 40px ${style.stack}`]
}

/**
 * Waits until the style's font files covering `text` are loaded, so canvas measuring and
 * drawing use the real font. Resolves true if anything had to be loaded.
 */
export async function loadFont(style: TextStyle, text: string): Promise<boolean> {
  if (typeof document === 'undefined' || !document.fonts) return false
  const sample = text.trim() || 'Aa'
  const specs = fontSpecs(style)
  if (specs.every((s) => document.fonts.check(s, sample))) return false
  await Promise.all(specs.map((s) => document.fonts.load(s, sample).catch(() => [])))
  return true
}

/** Registers an uploaded font file. Throws if the browser can't read it. */
export async function registerCustomFont(blobId: string, blob: Blob): Promise<void> {
  const family = customFamily(blobId)
  for (const f of document.fonts) if (f.family === family || f.family === `"${family}"`) return
  // A weight range stops the browser faking bold on single-weight fonts; variable fonts still vary.
  const face = new FontFace(family, await blob.arrayBuffer(), { weight: '100 1000' })
  await face.load()
  document.fonts.add(face)
}
