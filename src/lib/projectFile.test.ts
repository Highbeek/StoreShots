import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { emptyProject, newSlide } from './project'
import { openProjectFile, saveProjectFile } from './projectFile'

const project = () => ({
  ...emptyProject(),
  name: 'Demo',
  locales: ['en-US', 'de-DE'],
  font: { id: 'custom', customId: 'font1', customName: 'Brand' },
  panorama: { ...emptyProject().panorama, kind: 'image' as const, imageId: 'pano' },
  slides: [
    newSlide({ title: 'Hi **there**', screenshotId: 'img1', translations: { 'de-DE': { title: 'Hallo', subtitle: '' } } }),
  ],
})

const blobs: Record<string, Blob> = {
  img1: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }),
  pano: new Blob([new Uint8Array([4, 5])], { type: 'image/jpeg' }),
  font1: new Blob([new Uint8Array([6])], { type: 'font/woff2' }),
}

describe('project files', () => {
  it('round-trips the project with its images, panorama and font', async () => {
    const p = project()
    const { file, missing } = await saveProjectFile(p, async (id) => blobs[id])
    expect(missing).toEqual([])
    const opened = await openProjectFile(file)
    expect(opened.project).toEqual(p)
    expect(opened.missing).toEqual([])
    expect([...opened.blobs.keys()].sort()).toEqual(['font1', 'img1', 'pano'])
    const img = opened.blobs.get('img1')!
    expect(img.type).toBe('image/png')
    expect([...new Uint8Array(await img.arrayBuffer())]).toEqual([1, 2, 3])
  })

  it('reports images that were not available when saving', async () => {
    const { file, missing } = await saveProjectFile(project(), async (id) => (id === 'img1' ? undefined : blobs[id]))
    expect(missing).toEqual(['img1'])
    expect((await openProjectFile(file)).missing).toEqual(['img1'])
  })

  it('rejects files that are not project files', async () => {
    await expect(openProjectFile(new Blob(['hello']))).rejects.toThrow(/not a project file/)
    const zip = new JSZip()
    zip.file('project.json', JSON.stringify({ format: 'other', version: 1 }))
    await expect(openProjectFile(await zip.generateAsync({ type: 'blob' }))).rejects.toThrow(/not saved by/)
    const newer = new JSZip()
    newer.file('project.json', JSON.stringify({ format: 'store-screenshot-framer', version: 99, project: {} }))
    await expect(openProjectFile(await newer.generateAsync({ type: 'blob' }))).rejects.toThrow(/newer version/)
  })

  it('cleans up hand-edited project data on open', async () => {
    const zip = new JSZip()
    zip.file(
      'project.json',
      JSON.stringify({ format: 'store-screenshot-framer', version: 1, project: { slides: [{ layout: 'sideways' }] }, blobs: {} }),
    )
    const opened = await openProjectFile(await zip.generateAsync({ type: 'blob' }))
    expect(opened.project.slides[0].layout).toBe('caption-top')
  })
})
