import JSZip from 'jszip'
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

/** Renders one slide at full size and returns a 24-bit RGB PNG. */
export async function renderSlidePng(project: Project, index: number, size: StoreSize, images: ImageLookup) {
  const { ctx } = makeCanvas(size.width, size.height)
  renderSlide(ctx, project.slides[index], size.width, size.height, images)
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
  const total = sizes.length * project.slides.length
  let done = 0
  for (const size of sizes) {
    for (let i = 0; i < project.slides.length; i++) {
      onProgress({ done, total, label: `${size.label} · slide ${i + 1}` })
      await nextFrame() // keep the UI responsive
      const png = await renderSlidePng(project, i, size, images)
      zip.file(exportPath(size.folder, i, project.slides[i].title), png, { compression: 'STORE' })
      done++
    }
  }
  zip.file(
    'README.txt',
    [
      `${project.name}: exported by Store Screenshot Framer`,
      '',
      ...sizes.map((s) => `${s.folder}  ${s.width}x${s.height}  ${s.description}`),
      '',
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
