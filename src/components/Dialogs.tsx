import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Issue } from '../lib/checks'
import type { ExportProgress } from '../lib/export'
import { localeLabel, LOCALES } from '../lib/locales'
import { APPLE_SOURCE, GOOGLE_SOURCE, STORE_SIZES } from '../lib/sizes'

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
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
  locales: string[]
  issues: Issue[]
  onSelectSlide: (index: number) => void
  progress: ExportProgress | null
  onExport: () => void
}

function IssueList({ issues, onSelectSlide }: { issues: Issue[]; onSelectSlide: (index: number) => void }) {
  if (!issues.length) {
    return (
      <p className="check-ok" role="status">
        ✓ Ready to upload: no problems found.
      </p>
    )
  }
  const errors = issues.filter((i) => i.level === 'error').length
  return (
    <section className="checks" aria-label="Pre-export check">
      <h3>
        {errors ? `${errors} problem${errors === 1 ? '' : 's'} the store will reject` : 'Worth a look before you upload'}
        {errors > 0 && issues.length > errors && ` · ${issues.length - errors} warning${issues.length - errors === 1 ? '' : 's'}`}
      </h3>
      <ul>
        {issues.map((issue, k) => (
          <li key={k} className={issue.level}>
            <span className="badge">{issue.level === 'error' ? 'Error' : 'Warning'}</span>
            <span>
              {issue.text}
              {issue.slide !== undefined && (
                <>
                  {' '}
                  <button type="button" className="link" onClick={() => onSelectSlide(issue.slide!)}>
                    Show slide
                  </button>
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function ExportDialog({
  open,
  onClose,
  selected,
  onToggle,
  slideCount,
  locales,
  issues,
  onSelectSlide,
  progress,
  onExport,
}: ExportProps) {
  const count = selected.length * slideCount * locales.length
  const busy = progress !== null
  const errors = issues.some((i) => i.level === 'error')
  return (
    <Modal open={open} onClose={busy ? () => {} : onClose} title="Export">
      <p className="muted">
        Every slide is rendered at each size you pick, in your browser, and saved as one ZIP with a folder per size.
        PNGs are 24-bit RGB with no alpha channel, as both stores require.
        {locales.length > 1 && (
          <>
            {' '}
            With {locales.length} languages ({locales.map(localeLabel).join(', ')}), each store folder gets a folder per
            language.
          </>
        )}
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
      <IssueList issues={issues} onSelectSlide={onSelectSlide} />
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
          {busy ? 'Exporting…' : `Download ZIP${errors ? ' anyway' : ''} (${count} PNG${count === 1 ? '' : 's'})`}
        </button>
      </div>
    </Modal>
  )
}

interface LanguagesProps {
  open: boolean
  onClose: () => void
  locales: string[]
  onAdd: (code: string) => void
  onRemove: (code: string) => void
  onMakeMain: (code: string) => void
  onDownloadCsv: () => void
  onImportCsv: (file: File) => void
}

export function LanguagesDialog({
  open,
  onClose,
  locales,
  onAdd,
  onRemove,
  onMakeMain,
  onDownloadCsv,
  onImportCsv,
}: LanguagesProps) {
  const available = LOCALES.filter((l) => !locales.includes(l.code))
  const [pick, setPick] = useState('')
  const csvInput = useRef<HTMLInputElement>(null)
  const choice = available.some((l) => l.code === pick) ? pick : (available[0]?.code ?? '')
  return (
    <Modal open={open} onClose={onClose} title="Languages">
      <p className="muted">
        Each slide gets a caption per language. Untranslated fields use the main language. With more than one language,
        the export has a folder per language.
      </p>
      <ul className="locale-list">
        {locales.map((code, i) => (
          <li key={code}>
            <span>
              <strong>{localeLabel(code)}</strong> <code>{code}</code>
              {i === 0 && <span className="pill">Main</span>}
            </span>
            {i > 0 && (
              <span className="row">
                <button type="button" className="link" onClick={() => onMakeMain(code)}>
                  Make main
                </button>
                <button type="button" className="ghost" aria-label={`Remove ${localeLabel(code)}`} onClick={() => onRemove(code)}>
                  Remove
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
      {available.length > 0 && (
        <div className="row locale-add">
          <select aria-label="Language to add" value={choice} onChange={(e) => setPick(e.target.value)}>
            {available.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label} ({l.code})
              </option>
            ))}
          </select>
          <button type="button" onClick={() => choice && onAdd(choice)}>
            + Add language
          </button>
        </div>
      )}
      <h3>Work with a translator</h3>
      <p className="muted">
        Download every caption as a spreadsheet (one column per language), fill in the empty cells in Excel, Numbers or
        Google Sheets, save it as CSV and import it here. Empty cells leave the existing text alone; a column for a new
        language code adds that language.
      </p>
      <div className="row">
        <button type="button" onClick={onDownloadCsv}>
          Download captions CSV
        </button>
        <button type="button" onClick={() => csvInput.current?.click()}>
          Import CSV…
        </button>
        <input
          ref={csvInput}
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) onImportCsv(f)
            e.target.value = ''
          }}
        />
      </div>
      <div className="dialog-actions">
        <button type="button" className="primary" onClick={onClose}>
          Done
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
  ['E', 'Open export (with a pre-upload check)'],
  ['L', 'Languages'],
  ['P', 'Store preview: your slides at real size in a store listing'],
  ['⌘/Ctrl + S', 'Save project file (images and font included)'],
  ['⌘/Ctrl + O', 'Open project file'],
  ['⌘/Ctrl + B', 'In a caption: highlight the selected words'],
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
