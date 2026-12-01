import { useId, useRef, type DragEvent, type KeyboardEvent, type ReactNode } from 'react'
import { toggleMarks } from '../lib/highlight'
import { CUSTOM_FONT_ID, FONT_FILE_ACCEPT, FONTS, resolveFont, stackFor } from '../lib/fonts'
import { captionFor, isRtl, localeLabel, setCaptionField } from '../lib/locales'
import { FRAME_LABELS, LAYOUT_LABELS, type Background, type FontChoice,
  type Panorama, type FrameKind, type LayoutKind, type Slide } from '../lib/types'

export type ImageSlot = 'screenshot' | 'secondary' | 'background' | 'panorama'
export type ApplyField = 'background' | 'frame' | 'layout' | 'textColor'

interface Props {
  slide: Slide
  index: number
  /** Language whose caption is being edited. */
  locale: string
  /** Main language (project.locales[0]). */
  primary: string
  thumbs: Map<string, string>
  /** Project-wide caption font. */
  font: FontChoice
  onFont: (id: string) => void
  onFontFile: (file: File) => void
  /** Project-wide panorama background. */
  panorama: Panorama
  onPanorama: (patch: Partial<Panorama>) => void
  /** Switches every slide's background to the panorama. */
  onPanoramaAll: () => void
  onChange: (patch: Partial<Slide>) => void
  onImage: (slot: ImageSlot, file: File) => void
  onApplyToAll: (field: ApplyField) => void
}

function Field({ label, children, hint }: { label: string; children: (id: string) => ReactNode; hint?: string }) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children(id)}
      {hint && <p className="hint">{hint}</p>}
    </div>
  )
}

function ImagePicker({
  label,
  thumb,
  onFile,
  onClear,
}: {
  label: string
  thumb?: string
  onFile: (f: File) => void
  onClear?: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const f = [...e.dataTransfer.files].find((file) => file.type.startsWith('image/'))
    if (f) onFile(f)
  }
  return (
    <div className="image-picker" onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
      {thumb ? <img src={thumb} alt="" /> : <div className="image-empty" aria-hidden />}
      <div className="image-picker-actions">
        <button type="button" onClick={() => input.current?.click()}>
          {thumb ? `Replace ${label.toLowerCase()}` : `Choose ${label.toLowerCase()}`}
        </button>
        {thumb && onClear && (
          <button type="button" className="ghost" onClick={onClear}>
            Remove
          </button>
        )}
        <span className="hint">or drop an image here</span>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onFile(f)
          e.target.value = ''
        }}
      />
    </div>
  )
}

function ApplyAll({ onClick, what }: { onClick: () => void; what: string }) {
  return (
    <button type="button" className="link" onClick={onClick}>
      Apply {what} to all slides
    </button>
  )
}

function FontPicker({ font, onFont, onFontFile }: Pick<Props, 'font' | 'onFont' | 'onFontFile'>) {
  const input = useRef<HTMLInputElement>(null)
  const custom = font.customId ? resolveFont({ ...font, id: CUSTOM_FONT_ID }) : null
  const options = [...FONTS, ...(custom ? [custom] : [])]
  return (
    <>
      <div className="font-grid" role="radiogroup" aria-label="Caption font">
        {options.map((f) => (
          <label key={f.id} className={font.id === f.id ? 'on' : ''}>
            <input type="radio" name="caption-font" checked={font.id === f.id} onChange={() => onFont(f.id)} />
            <span className="font-sample" style={{ fontFamily: stackFor(f), fontWeight: f.titleWeight }} aria-hidden>
              Aa
            </span>
            <span className="font-name">{f.label}</span>
          </label>
        ))}
      </div>
      <div className="row">
        <button type="button" onClick={() => input.current?.click()}>
          {custom ? 'Replace your font…' : 'Upload your font…'}
        </button>
      </div>
      <p className="hint">
        Used on every slide. Upload a .ttf, .otf, .woff or .woff2 (your brand font); it stays in this browser. Characters a
        font doesn't have, like Japanese or Arabic, use the system font.
      </p>
      <input
        ref={input}
        type="file"
        accept={FONT_FILE_ACCEPT}
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onFontFile(f)
          e.target.value = ''
        }}
      />
    </>
  )
}

function PanoramaControls({
  panorama: p,
  thumb,
  onPanorama,
  onImage,
  onAll,
}: {
  panorama: Panorama
  thumb?: string
  onPanorama: (patch: Partial<Panorama>) => void
  onImage: (f: File) => void
  onAll: () => void
}) {
  return (
    <>
      <p className="hint">
        One background that flows across every slide set to Panorama, as if they stood side by side. Changes here affect
        all of them.
      </p>
      <div className="segmented small" role="radiogroup" aria-label="Panorama type">
        {(['gradient', 'image'] as const).map((k) => (
          <label key={k} className={p.kind === k ? 'on' : ''}>
            <input type="radio" name="panorama-kind" checked={p.kind === k} onChange={() => onPanorama({ kind: k })} />
            {k === 'gradient' ? 'Gradient' : 'Wide image'}
          </label>
        ))}
      </div>
      {p.kind === 'gradient' ? (
        <>
          <div className="row">
            <Field label="Left">
              {(id) => <input id={id} type="color" value={p.from} onChange={(e) => onPanorama({ from: e.target.value })} />}
            </Field>
            <Field label="Middle">
              {(id) => <input id={id} type="color" value={p.via} onChange={(e) => onPanorama({ via: e.target.value })} />}
            </Field>
            <Field label="Right">
              {(id) => <input id={id} type="color" value={p.to} onChange={(e) => onPanorama({ to: e.target.value })} />}
            </Field>
          </div>
          <Field label={`Angle: ${p.angle}°`}>
            {(id) => (
              <input
                id={id}
                type="range"
                min={0}
                max={360}
                step={5}
                value={p.angle}
                onChange={(e) => onPanorama({ angle: Number(e.target.value) })}
              />
            )}
          </Field>
        </>
      ) : (
        <>
          <ImagePicker label="Panorama image" thumb={thumb} onFile={onImage} onClear={() => onPanorama({ imageId: null })} />
          <p className="hint">Use a wide image: about as wide as all your slides together (e.g. 6600 × 2868 for 5 slides).</p>
          <Field label={`Darken: ${Math.round(p.dim * 100)}%`}>
            {(id) => (
              <input
                id={id}
                type="range"
                min={0}
                max={0.8}
                step={0.05}
                value={p.dim}
                onChange={(e) => onPanorama({ dim: Number(e.target.value) })}
              />
            )}
          </Field>
        </>
      )}
      <button type="button" className="link" onClick={onAll}>
        Use the panorama on all slides
      </button>
    </>
  )
}

export function Inspector({
  slide,
  index,
  locale,
  primary,
  thumbs,
  font,
  onFont,
  onFontFile,
  panorama,
  onPanorama,
  onPanoramaAll,
  onChange,
  onImage,
  onApplyToAll,
}: Props) {
  const translating = locale !== primary
  const own = translating ? (slide.translations[locale] ?? { title: '', subtitle: '' }) : slide
  const main = captionFor(slide, primary, primary)
  const dir = isRtl(locale) ? 'rtl' : undefined
  const setText = (field: 'title' | 'subtitle', value: string) =>
    onChange(setCaptionField(slide, locale, primary, field, value))
  // ⌘B / Ctrl+B wraps the selected words in ** to highlight them (or unwraps them).
  const onCaptionKey = (field: 'title' | 'subtitle') => (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'b') return
    e.preventDefault()
    const el = e.currentTarget
    const next = toggleMarks(el.value, el.selectionStart, el.selectionEnd)
    if (next.value === el.value) return
    setText(field, next.value)
    requestAnimationFrame(() => el.setSelectionRange(next.start, next.end))
  }
  const bg = slide.background
  const setBg = (patch: Partial<Background>) => onChange({ background: { ...bg, ...patch } })
  const thumb = (id: string | null) => (id ? thumbs.get(id) : undefined)

  return (
    <aside className="inspector" aria-label={`Slide ${index + 1} settings`}>
      <h2>Slide {index + 1}</h2>

      <section>
        <h3>Screenshot</h3>
        <ImagePicker label="Screenshot" thumb={thumb(slide.screenshotId)} onFile={(f) => onImage('screenshot', f)} />
        {slide.layout === 'two-devices' && (
          <>
            <h4>Second screenshot (back device)</h4>
            <ImagePicker
              label="Screenshot"
              thumb={thumb(slide.secondaryScreenshotId)}
              onFile={(f) => onImage('secondary', f)}
              onClear={() => onChange({ secondaryScreenshotId: null })}
            />
          </>
        )}
      </section>

      <section>
        <h3>Caption{translating && ` · ${localeLabel(locale)}`}</h3>
        <Field
          label="Title"
          hint={
            translating
              ? `Left empty, the ${localeLabel(primary)} title is used. Enter adds a line break; **word** or ⌘B highlights.`
              : 'Enter adds a line break. Wrap words in **double asterisks** (or select them and press ⌘B) to highlight them.'
          }
        >
          {(id) => (
            <textarea
              id={id}
              rows={2}
              lang={locale}
              dir={dir}
              value={own.title}
              placeholder={translating ? main.title : undefined}
              onChange={(e) => setText('title', e.target.value)}
              onKeyDown={onCaptionKey('title')}
            />
          )}
        </Field>
        <Field label="Subtitle (optional)">
          {(id) => (
            <textarea
              id={id}
              rows={2}
              lang={locale}
              dir={dir}
              value={own.subtitle}
              placeholder={translating ? main.subtitle : undefined}
              onChange={(e) => setText('subtitle', e.target.value)}
              onKeyDown={onCaptionKey('subtitle')}
            />
          )}
        </Field>
        <div className="row">
          <Field label="Text colour">
            {(id) => (
              <input id={id} type="color" value={slide.textColor} onChange={(e) => onChange({ textColor: e.target.value })} />
            )}
          </Field>
          <Field label="Highlight">
            {(id) => (
              <input
                id={id}
                type="color"
                value={slide.highlightColor}
                onChange={(e) => onChange({ highlightColor: e.target.value })}
              />
            )}
          </Field>
          <ApplyAll what="text colours" onClick={() => onApplyToAll('textColor')} />
        </div>
      </section>

      <section>
        <h3>Font</h3>
        <FontPicker font={font} onFont={onFont} onFontFile={onFontFile} />
      </section>

      <section>
        <h3>Layout</h3>
        <div className="segmented" role="radiogroup" aria-label="Layout">
          {(Object.keys(LAYOUT_LABELS) as LayoutKind[]).map((k) => (
            <label key={k} className={slide.layout === k ? 'on' : ''}>
              <input
                type="radio"
                name={`layout-${slide.id}`}
                checked={slide.layout === k}
                onChange={() => onChange({ layout: k })}
              />
              {LAYOUT_LABELS[k]}
            </label>
          ))}
        </div>
        <ApplyAll what="layout" onClick={() => onApplyToAll('layout')} />
      </section>

      <section>
        <h3>Device frame</h3>
        <div className="segmented" role="radiogroup" aria-label="Device frame">
          {(Object.keys(FRAME_LABELS) as FrameKind[]).map((k) => (
            <label key={k} className={slide.frame === k ? 'on' : ''}>
              <input type="radio" name={`frame-${slide.id}`} checked={slide.frame === k} onChange={() => onChange({ frame: k })} />
              {FRAME_LABELS[k]}
            </label>
          ))}
        </div>
        {slide.frame !== 'none' && (
          <div className="segmented small" role="radiogroup" aria-label="Frame finish">
            {(['dark', 'light'] as const).map((k) => (
              <label key={k} className={slide.frameStyle === k ? 'on' : ''}>
                <input
                  type="radio"
                  name={`finish-${slide.id}`}
                  checked={slide.frameStyle === k}
                  onChange={() => onChange({ frameStyle: k })}
                />
                {k === 'dark' ? 'Dark finish' : 'Light finish'}
              </label>
            ))}
          </div>
        )}
        <p className="hint">On iPad sizes, phone frames are drawn as a generic tablet; on iPhone Duo sizes, as a generic foldable.</p>
        <ApplyAll what="frame" onClick={() => onApplyToAll('frame')} />
      </section>

      <section>
        <h3>Background</h3>
        <div className="segmented" role="radiogroup" aria-label="Background type">
          {(['solid', 'gradient', 'image', 'panorama'] as const).map((k) => (
            <label key={k} className={bg.kind === k ? 'on' : ''}>
              <input type="radio" name={`bg-${slide.id}`} checked={bg.kind === k} onChange={() => setBg({ kind: k })} />
              {k[0].toUpperCase() + k.slice(1)}
            </label>
          ))}
        </div>
        {bg.kind === 'solid' && (
          <Field label="Colour">
            {(id) => <input id={id} type="color" value={bg.color} onChange={(e) => setBg({ color: e.target.value })} />}
          </Field>
        )}
        {bg.kind === 'gradient' && (
          <>
            <div className="row">
              <Field label="From">
                {(id) => <input id={id} type="color" value={bg.from} onChange={(e) => setBg({ from: e.target.value })} />}
              </Field>
              <Field label="To">
                {(id) => <input id={id} type="color" value={bg.to} onChange={(e) => setBg({ to: e.target.value })} />}
              </Field>
              <button
                type="button"
                className="ghost"
                aria-label="Swap gradient colours"
                onClick={() => setBg({ from: bg.to, to: bg.from })}
              >
                ⇄
              </button>
            </div>
            <Field label={`Angle: ${bg.angle}°`}>
              {(id) => (
                <input
                  id={id}
                  type="range"
                  min={0}
                  max={360}
                  step={5}
                  value={bg.angle}
                  onChange={(e) => setBg({ angle: Number(e.target.value) })}
                />
              )}
            </Field>
          </>
        )}
        {bg.kind === 'image' && (
          <>
            <ImagePicker
              label="Background"
              thumb={thumb(bg.imageId)}
              onFile={(f) => onImage('background', f)}
              onClear={() => setBg({ imageId: null })}
            />
            <Field label={`Darken: ${Math.round(bg.dim * 100)}%`}>
              {(id) => (
                <input
                  id={id}
                  type="range"
                  min={0}
                  max={0.8}
                  step={0.05}
                  value={bg.dim}
                  onChange={(e) => setBg({ dim: Number(e.target.value) })}
                />
              )}
            </Field>
            <Field label="Fallback colour" hint="Shown until an image is chosen.">
              {(id) => <input id={id} type="color" value={bg.color} onChange={(e) => setBg({ color: e.target.value })} />}
            </Field>
          </>
        )}
        {bg.kind === 'panorama' && (
          <PanoramaControls
            panorama={panorama}
            thumb={thumb(panorama.imageId)}
            onPanorama={onPanorama}
            onImage={(f) => onImage('panorama', f)}
            onAll={onPanoramaAll}
          />
        )}
        {bg.kind !== 'panorama' && <ApplyAll what="background" onClick={() => onApplyToAll('background')} />}
      </section>
    </aside>
  )
}
