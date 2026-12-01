import { describe, expect, it } from 'vitest'
import {
  emptyProject,
  exportPath,
  loadProject,
  newSlide,
  normalizeProject,
  referencedImageIds,
  saveProject,
  slugify,
  STORAGE_KEY,
} from './project'

class MemoryStorage {
  data = new Map<string, string>()
  getItem(k: string) {
    return this.data.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.data.set(k, v)
  }
}

describe('persistence', () => {
  it('round-trips a project through storage', () => {
    const s = new MemoryStorage()
    const p = { ...emptyProject(), name: 'Demo', slides: [newSlide({ title: 'Hello', screenshotId: 'img1' })] }
    expect(saveProject(p, s)).toBe(true)
    expect(loadProject(s)).toEqual(p)
  })

  it('returns null for missing or corrupt data', () => {
    const s = new MemoryStorage()
    expect(loadProject(s)).toBeNull()
    s.setItem(STORAGE_KEY, '{not json')
    expect(loadProject(s)).toBeNull()
  })

  it('reports a failed save (e.g. quota exceeded)', () => {
    const throwing = {
      setItem() {
        throw new Error('QuotaExceededError')
      },
    }
    expect(saveProject(emptyProject(), throwing)).toBe(false)
  })

  it('normalizes unknown values to safe defaults', () => {
    const p = normalizeProject({
      slides: [{ title: 'x', layout: 'sideways', frame: 'nokia', background: { kind: 'plaid', dim: 5 } }],
      exportSizeIds: ['apple-ipad-13', 'made-up'],
      previewSizeId: 'nope',
    })
    expect(p.slides[0].layout).toBe('caption-top')
    expect(p.slides[0].frame).toBe('iphone')
    expect(p.slides[0].background.kind).toBe('gradient')
    expect(p.slides[0].background.dim).toBe(0.8)
    expect(p.exportSizeIds).toEqual(['apple-ipad-13'])
    expect(p.previewSizeId).toBe(emptyProject().previewSizeId)
  })
})

describe('highlights and panorama data', () => {
  it('gives old slides a highlight colour and old projects a default panorama', () => {
    const p = normalizeProject({ slides: [{ title: 'x' }] })
    expect(p.slides[0].highlightColor).toMatch(/^#/)
    expect(p.panorama.kind).toBe('gradient')
  })
  it('accepts panorama backgrounds and keeps the panorama image', () => {
    const p = normalizeProject({
      panorama: { kind: 'image', imageId: 'wide', dim: 9 },
      slides: [{ background: { kind: 'panorama' } }],
    })
    expect(p.slides[0].background.kind).toBe('panorama')
    expect(p.panorama).toMatchObject({ kind: 'image', imageId: 'wide', dim: 0.8 })
    expect(referencedImageIds(p).has('wide')).toBe(true)
  })
})

describe('helpers', () => {
  it('collects every referenced image id', () => {
    const p = {
      ...emptyProject(),
      slides: [
        newSlide({ screenshotId: 'a', secondaryScreenshotId: 'b' }),
        newSlide({ screenshotId: 'c', background: { ...newSlide().background, imageId: 'd' } }),
      ],
    }
    expect([...referencedImageIds(p)].sort()).toEqual(['a', 'b', 'c', 'd'])
  })

  it('slugifies titles for file names', () => {
    expect(slugify('Every naira, at a glance!')).toBe('every-naira-at-a-glance')
    expect(slugify('Café déjà vu')).toBe('cafe-deja-vu')
    expect(slugify('   ')).toBe('slide')
  })

  it('builds zero-padded export paths inside the size folder', () => {
    expect(exportPath('app-store/iphone-6.9in_1320x2868', 0, 'Send money')).toBe(
      'app-store/iphone-6.9in_1320x2868/01-send-money.png',
    )
    expect(exportPath('google-play/phone_1080x1920', 9, '')).toBe('google-play/phone_1080x1920/10-slide.png')
  })
})
