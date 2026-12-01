import { useMemo, useState } from 'react'
import type { TextStyle } from '../lib/fonts'
import { stripMarks } from '../lib/highlight'
import { computeLayout } from '../lib/layout'
import { canvasMeasure, type ImageLookup, type PanoramaSlice } from '../lib/render'
import type { StoreSize } from '../lib/sizes'
import { layoutCaption } from '../lib/text'
import type { Slide } from '../lib/types'
import { Modal } from './Dialogs'
import { SlideCanvas } from './SlideCanvas'

type View = 'search' | 'product' | 'play'

const VIEWS: { id: View; label: string }[] = [
  { id: 'search', label: 'App Store search' },
  { id: 'product', label: 'App Store page' },
  { id: 'play', label: 'Google Play page' },
]

/** Phone screen width in CSS points; screenshots are drawn at the size people see them. */
const PHONE_W = 393
const PAD = 16

/** Headlines smaller than this (CSS px, as seen on the phone) are hard to read in search results. */
export const MIN_READABLE_PX = 10

interface Props {
  open: boolean
  onClose: () => void
  appName: string
  /** Slides already in the language being previewed. */
  slides: Slide[]
  panoramas: PanoramaSlice[]
  appleSize: StoreSize
  googleSize: StoreSize
  images: ImageLookup
  imagesVersion: number
  fontsVersion: number
  text: TextStyle
  rtl: boolean
}

/** Height in CSS px of each slide's headline letters when shown `thumbH` px tall. */
function headlinePx(slides: Slide[], size: StoreSize, thumbH: number, text: TextStyle): number[] {
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) return slides.map(() => 0)
  const measure = canvasMeasure(ctx, text.stack)
  return slides.map((s) => {
    const L = computeLayout(size.width, size.height, s.layout, s.frame, size.canvas)
    const cap = layoutCaption(measure, stripMarks(s.title), stripMarks(s.subtitle), L.caption, L.unit, L.captionAlign, {
      title: text.titleWeight,
      subtitle: text.subtitleWeight,
    })
    return cap.title.lines.length ? (cap.title.fontSize * thumbH) / size.height : 0
  })
}

function AppIcon({ slide, name, size }: { slide?: Slide; name: string; size: number }) {
  const bg = slide?.background
  const background =
    bg?.kind === 'gradient' ? `linear-gradient(${bg.angle}deg, ${bg.from}, ${bg.to})` : (bg?.color ?? '#4f46e5')
  return (
    <div className="sp-icon" style={{ width: size, height: size, borderRadius: size * 0.225, background }} aria-hidden>
      <span style={{ fontSize: size * 0.45 }}>{(name.trim()[0] ?? 'A').toUpperCase()}</span>
    </div>
  )
}

export function StorePreviewDialog(props: Props) {
  const { open, onClose, appName, slides, panoramas, appleSize, googleSize, images, imagesVersion, fontsVersion, text, rtl } =
    props
  const [view, setView] = useState<View>('search')
  const size = view === 'play' ? googleSize : appleSize
  const name = appName.trim() || 'Your app'

  // Search results show three screenshots side by side across the screen.
  const searchW = (PHONE_W - PAD * 2 - 8 * 2) / 3
  const searchH = Math.round((searchW * appleSize.height) / appleSize.width)
  const productH = 500
  const playH = 300
  const thumbH = view === 'search' ? searchH : view === 'product' ? productH : playH
  const shown = useMemo(() => (view === 'search' ? slides.slice(0, 3) : slides), [view, slides])

  // fontsVersion bumps once the caption font has loaded, so text is measured in the real font.
  const px = useMemo(
    () => (open && view === 'search' && fontsVersion >= 0 ? headlinePx(shown, size, thumbH, text) : []),
    [open, view, shown, size, thumbH, text, fontsVersion],
  )
  const tooSmall = px.filter((p) => p > 0 && p < MIN_READABLE_PX).length

  const canvas = (s: Slide, i: number) => (
    <SlideCanvas
      key={s.id}
      slide={s}
      size={size}
      images={images}
      imagesVersion={imagesVersion}
      fontsVersion={fontsVersion}
      height={thumbH}
      text={text}
      rtl={rtl}
      panorama={panoramas[i]}
    />
  )

  return (
    <Modal open={open} onClose={onClose} title="Store preview">
      <div className="segmented small sp-views" role="radiogroup" aria-label="Store view">
        {VIEWS.map((v) => (
          <label key={v.id} className={view === v.id ? 'on' : ''}>
            <input type="radio" name="store-view" checked={view === v.id} onChange={() => setView(v.id)} />
            {v.label}
          </label>
        ))}
      </div>
      <p className="muted">
        {view === 'search'
          ? 'Most people decide here. Your first three slides, at the size they appear in search results on a 6.3" iPhone.'
          : view === 'product'
            ? 'The product page: screenshots at roughly real size; swipe sideways to see them all.'
            : 'A Google Play listing on a phone, at roughly real size.'}{' '}
        Layout is a generic approximation, not the stores' exact design.
      </p>

      {slides.length === 0 ? (
        <p className="muted">Add slides to preview them.</p>
      ) : (
        <div className="sp-phone" style={{ width: PHONE_W }}>
          <div className="sp-header">
            <AppIcon slide={slides[0]} name={name} size={view === 'product' ? 96 : 60} />
            <div className="sp-meta">
              <strong>{name}</strong>
              <span>{view === 'play' ? 'Your company' : 'Your subtitle'}</span>
              <span className="sp-stars" aria-hidden>
                ★★★★★
              </span>
            </div>
            <span className="sp-get" aria-hidden>
              {view === 'play' ? 'Install' : 'Get'}
            </span>
          </div>
          <div className={`sp-shots ${view}`} style={{ padding: `0 ${PAD}px` }}>
            {shown.map((s, i) =>
              view === 'search' ? (
                <figure key={s.id}>
                  {canvas(s, i)}
                  {px[i] > 0 && (
                    <figcaption className={px[i] < MIN_READABLE_PX ? 'warn' : ''}>
                      Headline {px[i].toFixed(1)}px
                    </figcaption>
                  )}
                </figure>
              ) : (
                canvas(s, i)
              ),
            )}
          </div>
        </div>
      )}
      {view === 'search' && tooSmall > 0 && (
        <p className="sp-advice" role="status">
          {tooSmall === 1 ? 'One headline is' : `${tooSmall} headlines are`} under {MIN_READABLE_PX}px here, which is hard
          to read while scrolling. Shorten the caption (fewer words means bigger text) or use a layout with more room for
          the caption.
        </p>
      )}
    </Modal>
  )
}
