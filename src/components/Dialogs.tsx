import { useEffect, useRef, type ReactNode } from 'react'
import type { ExportProgress } from '../lib/export'
import { APPLE_SOURCE, GOOGLE_SOURCE, STORE_SIZES } from '../lib/sizes'

function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby={`${title}-h`}>
      <div className="dialog-head">
        <h2 id={`${title}-h`}>{title}</h2>
        <button type="button" className="ghost" aria-label="Close" onClick={onClose}>
          ✕
        </button>
      </div>
      {children}
    </dialog>
  )
}

interface ExportProps {
  open: boolean
  onClose: () => void
  selected: string[]
  onToggle: (id: string) => void
  slideCount: number
  progress: ExportProgress | null
  onExport: () => void
}

export function ExportDialog({ open, onClose, selected, onToggle, slideCount, progress, onExport }: ExportProps) {
  const count = selected.length * slideCount
  const busy = progress !== null
  return (
    <Modal open={open} onClose={busy ? () => {} : onClose} title="Export">
      <p className="muted">
        Every slide is rendered at each size you pick, in your browser, and saved as one ZIP with a folder per size.
        PNGs are 24-bit RGB with no alpha channel, as both stores require.
      </p>
      {(['apple', 'google'] as const).map((store) => (
        <fieldset key={store} disabled={busy}>
          <legend>
            {store === 'apple' ? 'App Store' : 'Google Play'}{' '}
            <a href={store === 'apple' ? APPLE_SOURCE : GOOGLE_SOURCE} target="_blank" rel="noreferrer">
              spec
            </a>
          </legend>
          {STORE_SIZES.filter((s) => s.store === store).map((s) => (
            <label key={s.id} className="size-option">
              <input type="checkbox" checked={selected.includes(s.id)} onChange={() => onToggle(s.id)} />
              <span>
                <strong>{s.label}</strong> <code>{s.width} × {s.height}</code>
                <span className="hint">{s.description}</span>
              </span>
            </label>
          ))}
        </fieldset>
      ))}
      {progress && (
        <div className="progress" role="status" aria-live="polite">
          <progress max={progress.total} value={progress.done} />
          <span>
            {progress.done}/{progress.total} · {progress.label}
          </span>
        </div>
      )}
      <div className="dialog-actions">
        <button type="button" className="ghost" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button type="button" className="primary" onClick={onExport} disabled={busy || count === 0}>
          {busy ? 'Exporting…' : `Download ZIP (${count} PNG${count === 1 ? '' : 's'})`}
        </button>
      </div>
    </Modal>
  )
}

const SHORTCUTS: [string, string][] = [
  ['← / →', 'Select previous / next slide'],
  ['Alt + ← / →', 'Move slide left / right'],
  ['A', 'Add screenshots (each becomes a slide)'],
  ['⌘/Ctrl + D', 'Duplicate slide'],
  ['Delete / Backspace', 'Remove slide'],
  ['⌘/Ctrl + Z', 'Undo remove'],
  ['⌘/Ctrl + V', 'Paste an image as a new slide'],
  ['E', 'Open export'],
  ['?', 'Show this help'],
]

export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Keyboard shortcuts">
      <dl className="shortcuts">
        {SHORTCUTS.map(([k, d]) => (
          <div key={k}>
            <dt>
              <kbd>{k}</kbd>
            </dt>
            <dd>{d}</dd>
          </div>
        ))}
      </dl>
      <p className="muted">Shortcuts are ignored while you are typing in a field. Tab moves through every control.</p>
    </Modal>
  )
}
