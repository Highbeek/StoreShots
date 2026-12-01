import JSZip from 'jszip'
import { textStyle } from './fonts'
import { isRtl, localeFolder, localeLabel, localizedSlide, primaryLocale } from './locales'
import { encodeRgbPng } from './png'
import { exportPath } from './project'
import { renderSlide, type ImageLookup } from './render'
import type { StoreSize } from './sizes'
import type { Project } from './types'

export interface ExportProgress {
  done: number
  total: number
  label: string
}

function makeCanvas(w: number, h: number) {
  if (typeof OffscreenCanvas !== 'undefined') {
    const c = new OffscreenCanvas(w, h)
    return { ctx: c.getContext('2d') as OffscreenCanvasRenderingContext2D }
  }
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return { ctx: c.getContext('2d') as CanvasRenderingContext2D }
}

/** Renders one slide at full size, in `locale` (default: the main language), and returns a 24-bit RGB PNG. */
export async function renderSlidePng(
  project: Project,
  index: number,
  size: StoreSize,
  images: ImageLookup,
  locale = primaryLocale(project),
) {
  const { ctx } = makeCanvas(size.width, size.height)
  const slide = localizedSlide(project.slides[index], locale, primaryLocale(project))
  renderSlide(ctx, slide, size.width, size.height, images, {
    rtl: isRtl(locale),
    text: textStyle(project.font),
    canvas: size.canvas,
    panorama: { panorama: project.panorama, index, count: project.slides.length },
  })
  const data = ctx.getImageData(0, 0, size.width, size.height).data
  return encodeRgbPng(data, size.width, size.height)
}

const nextFrame = () => new Promise<void>((r) => setTimeout(r, 0))

export async function exportZip(
  project: Project,
  sizes: StoreSize[],
  images: ImageLookup,
  onProgress: (p: ExportProgress) => void,
): Promise<Blob> {
  const zip = new JSZip()
  const { locales } = project
  // One language keeps the original layout; several get a folder per language inside each store.
  const multi = locales.length > 1
  const total = locales.length * sizes.length * project.slides.length
  let done = 0
  for (const locale of locales) {
    for (const size of sizes) {
      const folder = multi ? localeFolder(size.folder, locale) : size.folder
      for (let i = 0; i < project.slides.length; i++) {
        onProgress({ done, total, label: `${multi ? `${localeLabel(locale)} · ` : ''}${size.label} · slide ${i + 1}` })
        await nextFrame() // keep the UI responsive
        const png = await renderSlidePng(project, i, size, images, locale)
        // File names use the main-language title, so every language folder lines up.
        zip.file(exportPath(folder, i, project.slides[i].title), png, { compression: 'STORE' })
        done++
      }
    }
  }
  zip.file(
    'README.txt',
    [
      `${project.name}: exported by StoreShots`,
      '',
      ...sizes.map((s) => `${s.folder}  ${s.width}x${s.height}  ${s.description}`),
      '',
      ...(multi
        ? [
            `Languages: ${locales.map((l) => `${l} (${localeLabel(l)})`).join(', ')}`,
            'Each store folder has one folder per language, e.g. app-store/<language>/<size>/.',
            'Check each code against the store\'s own list when uploading; a few differ (Apple uses zh-Hans for zh-CN).',
            '',
          ]
        : []),
      'All PNGs are 24-bit RGB with no alpha channel, as App Store Connect and Google Play require.',
    ].join('\n'),
  )
  onProgress({ done, total, label: 'Zipping…' })
  return zip.generateAsync({ type: 'blob' })
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
