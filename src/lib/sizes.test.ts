import { describe, expect, it } from 'vitest'
import {
  APPLE_ACCEPTED,
  checkGooglePhoneSize,
  DEFAULT_EXPORT_SIZE_IDS,
  getSize,
  GOOGLE_RULES,
  isAppleAccepted,
  STORE_SIZES,
} from './sizes'

describe('export size table', () => {
  it('has unique ids and unique ZIP folders', () => {
    expect(new Set(STORE_SIZES.map((s) => s.id)).size).toBe(STORE_SIZES.length)
    expect(new Set(STORE_SIZES.map((s) => s.folder)).size).toBe(STORE_SIZES.length)
  })

  it('pins the required default sizes to the exact pixel dimensions', () => {
    const dims = Object.fromEntries(STORE_SIZES.map((s) => [s.id, [s.width, s.height]]))
    expect(dims['apple-iphone-6.9']).toEqual([1320, 2868])
    expect(dims['apple-iphone-6.3']).toEqual([1206, 2622])
    expect(dims['apple-iphone-duo-outer']).toEqual([1398, 2034])
    expect(dims['apple-iphone-duo-inner']).toEqual([2007, 2853])
    expect(dims['apple-iphone-6.5']).toEqual([1284, 2778])
    expect(dims['apple-ipad-13']).toEqual([2064, 2752])
    expect(dims['google-phone']).toEqual([1080, 1920])
  })

  it('exports iPhone 6.9", the required iPhone 6.3", iPad 13" and Play phone by default', () => {
    expect(DEFAULT_EXPORT_SIZE_IDS).toEqual(['apple-iphone-6.9', 'apple-iphone-6.3', 'apple-ipad-13', 'google-phone'])
    expect(DEFAULT_EXPORT_SIZE_IDS.map((id) => getSize(id)!).some((s) => s.required)).toBe(true)
  })

  it('marks iPhone Duo sizes as foldable and iPad sizes as tablet', () => {
    for (const s of STORE_SIZES) {
      if (s.id.includes('duo')) expect(s.canvas, s.id).toBe('foldable')
      if (s.id.includes('ipad')) expect(s.canvas, s.id).toBe('tablet')
    }
  })

  it('only uses sizes Apple lists as accepted for each slot', () => {
    for (const s of STORE_SIZES.filter((x) => x.store === 'apple')) {
      const slot = s.id.replace(/^apple-/, '').replace(/-\d{4}$/, '') as keyof typeof APPLE_ACCEPTED
      expect(isAppleAccepted(slot, s.width, s.height), s.id).toBe(true)
    }
  })

  it('keeps every Google size inside the Play limits and at 9:16 with ≥1080px', () => {
    for (const s of STORE_SIZES.filter((x) => x.store === 'google')) {
      expect(checkGooglePhoneSize(s.width, s.height), s.id).toEqual([])
      expect(s.width / s.height).toBeCloseTo(9 / 16, 5)
      expect(Math.min(s.width, s.height)).toBeGreaterThanOrEqual(GOOGLE_RULES.promoMinShortSide)
    }
  })

  it('is portrait everywhere and folders name the dimensions', () => {
    for (const s of STORE_SIZES) {
      expect(s.width).toBeLessThan(s.height)
      expect(s.folder).toContain(`${s.width}x${s.height}`)
      expect(s.folder.startsWith(s.store === 'apple' ? 'app-store/' : 'google-play/')).toBe(true)
    }
  })

  it('flags sizes outside Google limits', () => {
    expect(checkGooglePhoneSize(300, 600)).toContain('shorter side under 320px')
    expect(checkGooglePhoneSize(2000, 4000)).toContain('longer side over 3840px')
    expect(checkGooglePhoneSize(1000, 2400)).toContain('aspect ratio over 2.3:1')
  })

  it('looks sizes up by id', () => {
    expect(getSize('apple-ipad-13')?.width).toBe(2064)
    expect(getSize('nope')).toBeUndefined()
  })
})
