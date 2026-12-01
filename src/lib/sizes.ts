/**
 * Store screenshot sizes.
 *
 * Sources (checked 26 November 2026; Apple re-checked 30 November 2026 for the 6.3" requirement and iPhone Duo):
 * - Apple: "Screenshot specifications", App Store Connect Help
 *   https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications
 * - Google: "Add preview assets to showcase your app", Play Console Help
 *   https://support.google.com/googleplay/android-developer/answer/9866151
 *
 * All sizes are portrait (width < height). Both stores reject images with an
 * alpha channel, so every export is written as a 24-bit RGB PNG (see png.ts).
 */

import type { CanvasKind } from './types'

export type Store = 'apple' | 'google'

export interface StoreSize {
  id: string
  store: Store
  /** Short label shown in the UI. */
  label: string
  /** Which devices / slot this size is for. */
  description: string
  width: number
  height: number
  /** Folder name inside the exported ZIP. */
  folder: string
  /** Exported by default for a new project. */
  defaultOn: boolean
  /** Screen shape; decides the device frame. Derived from the aspect ratio when absent. */
  canvas?: CanvasKind
  /** App Store Connect requires at least one screenshot at this slot. */
  required?: boolean
}

export const APPLE_SOURCE =
  'https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications'
export const GOOGLE_SOURCE = 'https://support.google.com/googleplay/android-developer/answer/9866151'

export const STORE_SIZES: readonly StoreSize[] = [
  {
    id: 'apple-iphone-6.9',
    store: 'apple',
    label: 'iPhone 6.9"',
    description: 'iPhone with Dynamic Island, large display (e.g. 17 Pro Max, 16 Pro Max, Air)',
    width: 1320,
    height: 2868,
    folder: 'app-store/iphone-6.9in_1320x2868',
    defaultOn: true,
  },
  {
    id: 'apple-iphone-6.9-1290',
    store: 'apple',
    label: 'iPhone 6.9" (alt)',
    description: 'Also accepted for the 6.9" slot (15 Pro Max / 14 Pro Max native size)',
    width: 1290,
    height: 2796,
    folder: 'app-store/iphone-6.9in_1290x2796',
    defaultOn: false,
  },
  {
    id: 'apple-iphone-6.3',
    store: 'apple',
    label: 'iPhone 6.3"',
    description: 'iPhone with Dynamic Island, medium display (e.g. 17, 17 Pro, 16, 15). The iPhone size App Store Connect requires',
    width: 1206,
    height: 2622,
    folder: 'app-store/iphone-6.3in_1206x2622',
    defaultOn: true,
    required: true,
  },
  {
    id: 'apple-iphone-6.3-1179',
    store: 'apple',
    label: 'iPhone 6.3" (alt)',
    description: 'Also accepted for the 6.3" slot (15 Pro / 14 Pro native size)',
    width: 1179,
    height: 2556,
    folder: 'app-store/iphone-6.3in_1179x2556',
    defaultOn: false,
    required: true,
  },
  {
    id: 'apple-iphone-6.5',
    store: 'apple',
    label: 'iPhone 6.5"',
    description: 'iPhone with Face ID, large display (e.g. 14 Plus, 13 Pro Max). Only needed if you skip 6.9"',
    width: 1284,
    height: 2778,
    folder: 'app-store/iphone-6.5in_1284x2778',
    defaultOn: false,
  },
  {
    id: 'apple-iphone-6.5-1242',
    store: 'apple',
    label: 'iPhone 6.5" (alt)',
    description: 'Also accepted for the 6.5" slot (XS Max / 11 Pro Max native size)',
    width: 1242,
    height: 2688,
    folder: 'app-store/iphone-6.5in_1242x2688',
    defaultOn: false,
  },
  {
    id: 'apple-iphone-duo-outer',
    store: 'apple',
    label: 'iPhone Duo outer',
    description: 'iPhone Duo outer (folded) display. Required from April 2027 for apps built with the iOS 27.1 SDK; adds a "made for iPhone Duo" badge',
    width: 1398,
    height: 2034,
    folder: 'app-store/iphone-duo-outer_1398x2034',
    defaultOn: false,
    canvas: 'foldable',
  },
  {
    id: 'apple-iphone-duo-inner',
    store: 'apple',
    label: 'iPhone Duo inner',
    description: 'iPhone Duo inner (unfolded) display. A separate slot from the outer display',
    width: 2007,
    height: 2853,
    folder: 'app-store/iphone-duo-inner_2007x2853',
    defaultOn: false,
    canvas: 'foldable',
  },
  {
    id: 'apple-ipad-13',
    store: 'apple',
    label: 'iPad 13"',
    description: 'iPad 13" display (iPad Pro M4/M5, iPad Air M2 and later). Required if the app runs on iPad',
    width: 2064,
    height: 2752,
    folder: 'app-store/ipad-13in_2064x2752',
    defaultOn: true,
    canvas: 'tablet',
  },
  {
    id: 'apple-ipad-13-2048',
    store: 'apple',
    label: 'iPad 13" (alt)',
    description: 'Also accepted for the 13" slot (12.9" iPad Pro native size)',
    width: 2048,
    height: 2732,
    folder: 'app-store/ipad-13in_2048x2732',
    defaultOn: false,
    canvas: 'tablet',
  },
  {
    id: 'google-phone',
    store: 'google',
    label: 'Play phone',
    description: '9:16 portrait at the 1080px minimum Google recommends for promotion eligibility',
    width: 1080,
    height: 1920,
    folder: 'google-play/phone_1080x1920',
    defaultOn: true,
  },
  {
    id: 'google-phone-1440',
    store: 'google',
    label: 'Play phone (QHD)',
    description: 'Higher-resolution 9:16 portrait, still inside the 3840px limit',
    width: 1440,
    height: 2560,
    folder: 'google-play/phone_1440x2560',
    defaultOn: false,
  },
]

/** Exact sizes Apple lists as accepted for each slot (portrait). */
export const APPLE_ACCEPTED: Record<string, ReadonlyArray<readonly [number, number]>> = {
  'iphone-6.9': [
    [1260, 2736],
    [1290, 2796],
    [1320, 2868],
  ],
  'iphone-6.3': [
    [1179, 2556],
    [1206, 2622],
  ],
  'iphone-duo-outer': [[1398, 2034]],
  'iphone-duo-inner': [[2007, 2853]],
  'iphone-6.5': [
    [1242, 2688],
    [1284, 2778],
  ],
  'ipad-13': [
    [2048, 2732],
    [2064, 2752],
  ],
}

/** Google Play screenshot limits for phones. */
export const GOOGLE_RULES = {
  minSide: 320,
  maxSide: 3840,
  maxAspect: 2.3,
  promoMinShortSide: 1080,
  maxBytes: 8 * 1024 * 1024,
} as const

export function getSize(id: string): StoreSize | undefined {
  return STORE_SIZES.find((s) => s.id === id)
}

export const DEFAULT_EXPORT_SIZE_IDS = STORE_SIZES.filter((s) => s.defaultOn).map((s) => s.id)

/** Returns a list of problems (empty when the size is valid for Google Play phone screenshots). */
export function checkGooglePhoneSize(width: number, height: number): string[] {
  const problems: string[] = []
  const short = Math.min(width, height)
  const long = Math.max(width, height)
  if (short < GOOGLE_RULES.minSide) problems.push(`shorter side under ${GOOGLE_RULES.minSide}px`)
  if (long > GOOGLE_RULES.maxSide) problems.push(`longer side over ${GOOGLE_RULES.maxSide}px`)
  if (long / short > GOOGLE_RULES.maxAspect) problems.push(`aspect ratio over ${GOOGLE_RULES.maxAspect}:1`)
  return problems
}

/** True when width × height is one of Apple's accepted sizes for the given slot. */
export function isAppleAccepted(slot: keyof typeof APPLE_ACCEPTED, width: number, height: number): boolean {
  return (APPLE_ACCEPTED[slot] ?? []).some(([w, h]) => w === width && h === height)
}
