import { useId, useRef, type DragEvent, type ReactNode } from 'react'
import { FRAME_LABELS, LAYOUT_LABELS, type Background, type FrameKind, type LayoutKind, type Slide } from '../lib/types'

export type ImageSlot = 'screenshot' | 'secondary' | 'background'
export type ApplyField = 'background' | 'frame' | 'layout' | 'textColor'

interface Props {
  slide: Slide
  index: number
  thumbs: Map<string, string>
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

export function Inspector({ slide, index, thumbs, onChange, onImage, onApplyToAll }: Props) {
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
        <h3>Caption</h3>
        <Field label="Title" hint="Press Enter for a manual line break.">
          {(id) => (
            <textarea id={id} rows={2} value={slide.title} onChange={(e) => onChange({ title: e.target.value })} />
          )}
        </Field>
        <Field label="Subtitle (optional)">
          {(id) => (
            <textarea id={id} rows={2} value={slide.subtitle} onChange={(e) => onChange({ subtitle: e.target.value })} />
          )}
        </Field>
        <Field label="Text colour">
          {(id) => (
            <div className="row">
              <input id={id} type="color" value={slide.textColor} onChange={(e) => onChange({ textColor: e.target.value })} />
              <ApplyAll what="text colour" onClick={() => onApplyToAll('textColor')} />
            </div>
          )}
        </Field>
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
        <p className="hint">On iPad sizes, phone frames are drawn as a generic tablet.</p>
        <ApplyAll what="frame" onClick={() => onApplyToAll('frame')} />
      </section>

      <section>
        <h3>Background</h3>
        <div className="segmented" role="radiogroup" aria-label="Background type">
          {(['solid', 'gradient', 'image'] as const).map((k) => (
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
        <ApplyAll what="background" onClick={() => onApplyToAll('background')} />
      </section>
    </aside>
  )
}
