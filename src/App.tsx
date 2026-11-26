import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ExportDialog, ShortcutsDialog } from './components/Dialogs'
import { Inspector, type ApplyField, type ImageSlot } from './components/Inspector'
import { SlideCanvas } from './components/SlideCanvas'
import { downloadBlob, exportZip, type ExportProgress } from './lib/export'
import { collectGarbage, getImage, putImage } from './lib/imageStore'
import { emptyProject, loadProject, newSlide, referencedImageIds, saveProject, slugify, uid } from './lib/project'
import { buildSampleProject } from './lib/sample'
import { getSize, STORE_SIZES } from './lib/sizes'
import type { Project, Slide } from './lib/types'

interface LoadedImage {
  bitmap: ImageBitmap
  url: string
}

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))

const imageFiles = (list: FileList | File[] | null | undefined) =>
  [...(list ?? [])].filter((f) => /^image\/(png|jpe?g|webp)$/.test(f.type))

export default function App() {
  const [project, setProject] = useState<Project>(emptyProject)
  const [ready, setReady] = useState(false)
  const [selected, setSelected] = useState(0)
  const [images] = useState(() => new Map<string, LoadedImage>())
  const [imagesVersion, setImagesVersion] = useState(0)
  const [exportOpen, setExportOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [progress, setProgress] = useState<ExportProgress | null>(null)
  const [toast, setToast] = useState<{ text: string; undo?: boolean } | null>(null)
  const [removed, setRemoved] = useState<{ slide: Slide; index: number } | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const stripRef = useRef<HTMLDivElement>(null)

  const lookup = useMemo(() => ({ get: (id: string) => images.get(id)?.bitmap }), [images])
  // Object URLs for the inspector thumbnails (imagesVersion forces a refresh after loads).
  const thumbs = new Map<string, string>()
  if (imagesVersion >= 0) images.forEach((v, k) => thumbs.set(k, v.url))

  const loadBlob = useCallback(
    async (id: string, blob: Blob) => {
      const bitmap = await createImageBitmap(blob)
      images.set(id, { bitmap, url: URL.createObjectURL(blob) })
      setImagesVersion((v) => v + 1)
    },
    [images],
  )

  const addImage = useCallback(
    async (blob: Blob) => {
      const id = uid()
      await putImage(id, blob)
      await loadBlob(id, blob)
      return id
    },
    [loadBlob],
  )

  const loadSample = useCallback(async () => {
    const { project: p, images: blobs } = await buildSampleProject()
    await Promise.all([...blobs].map(([id, b]) => putImage(id, b).then(() => loadBlob(id, b))))
    setProject(p)
    setSelected(0)
  }, [loadBlob])

  // Boot: restore the saved project, or show the sample on first visit.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const saved = loadProject()
      if (saved) {
        const ids = referencedImageIds(saved)
        await Promise.all(
          [...ids].map(async (id) => {
            const blob = await getImage(id).catch(() => undefined)
            if (blob) await loadBlob(id, blob).catch(() => undefined)
          }),
        )
        if (cancelled) return
        setProject(saved)
        collectGarbage(ids)
      } else {
        await loadSample()
      }
      if (!cancelled) setReady(true)
    })()
    return () => {
      cancelled = true
    }
  }, [loadBlob, loadSample])

  // Persist (debounced).
  useEffect(() => {
    if (!ready) return
    const t = setTimeout(() => setSaveFailed(!saveProject(project)), 250)
    return () => clearTimeout(t)
  }, [project, ready])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(t)
  }, [toast])

  const slides = project.slides
  const current = slides[Math.min(selected, slides.length - 1)]
  const previewSize = getSize(project.previewSizeId) ?? STORE_SIZES[0]

  const updateSlide = useCallback((id: string, patch: Partial<Slide>) => {
    setProject((p) => ({ ...p, slides: p.slides.map((s) => (s.id === id ? { ...s, ...patch } : s)) }))
  }, [])

  const addSlidesFromFiles = useCallback(
    async (files: File[]) => {
      if (!files.length) return
      const ids = await Promise.all(files.map(addImage))
      setProject((p) => {
        const template = p.slides[Math.min(selected, p.slides.length - 1)]
        const made = ids.map((screenshotId) =>
          newSlide(
            template
              ? {
                  background: { ...template.background },
                  frame: template.frame,
                  frameStyle: template.frameStyle,
                  layout: template.layout === 'two-devices' ? 'caption-top' : template.layout,
                  textColor: template.textColor,
                  screenshotId,
                }
              : { screenshotId },
          ),
        )
        setSelected(p.slides.length)
        return { ...p, slides: [...p.slides, ...made] }
      })
      setToast({ text: `Added ${files.length} slide${files.length === 1 ? '' : 's'}` })
    },
    [addImage, selected],
  )

  const setImageSlot = async (slot: ImageSlot, file: File) => {
    if (!current) return
    const id = await addImage(file)
    if (slot === 'screenshot') updateSlide(current.id, { screenshotId: id })
    else if (slot === 'secondary') updateSlide(current.id, { secondaryScreenshotId: id })
    else updateSlide(current.id, { background: { ...current.background, kind: 'image', imageId: id } })
  }

  const applyToAll = (field: ApplyField) => {
    if (!current) return
    setProject((p) => ({
      ...p,
      slides: p.slides.map((s) => {
        if (field === 'background') return { ...s, background: { ...current.background } }
        if (field === 'frame') return { ...s, frame: current.frame, frameStyle: current.frameStyle }
        return { ...s, [field]: current[field] }
      }),
    }))
    setToast({ text: `Applied ${field === 'textColor' ? 'text colour' : field} to all slides` })
  }

  const moveSlide = useCallback((from: number, to: number) => {
    setProject((p) => {
      if (to < 0 || to >= p.slides.length) return p
      const next = [...p.slides]
      const [s] = next.splice(from, 1)
      next.splice(to, 0, s)
      return { ...p, slides: next }
    })
    setSelected(to)
  }, [])

  const duplicateSlide = useCallback((index: number) => {
    setProject((p) => {
      const s = p.slides[index]
      if (!s) return p
      const next = [...p.slides]
      next.splice(index + 1, 0, { ...s, id: uid(), background: { ...s.background } })
      return { ...p, slides: next }
    })
    setSelected(index + 1)
  }, [])

  const removeSlide = useCallback(
    (index: number) => {
      const s = slides[index]
      if (!s) return
      setRemoved({ slide: s, index })
      setProject((p) => ({ ...p, slides: p.slides.filter((_, i) => i !== index) }))
      setSelected(Math.max(0, Math.min(index, slides.length - 2)))
      setToast({ text: `Removed slide ${index + 1}`, undo: true })
    },
    [slides],
  )

  const undoRemove = useCallback(() => {
    if (!removed) return
    setProject((p) => {
      const next = [...p.slides]
      next.splice(removed.index, 0, removed.slide)
      return { ...p, slides: next }
    })
    setSelected(removed.index)
    setRemoved(null)
    setToast(null)
  }, [removed])

  const newProject = () => {
    if (slides.length && !confirm('Start a new empty project? The current slides will be removed.')) return
    setProject(emptyProject())
    setSelected(0)
    collectGarbage(new Set())
  }

  const runExport = async () => {
    const sizes = STORE_SIZES.filter((s) => project.exportSizeIds.includes(s.id))
    if (!sizes.length || !slides.length) return
    try {
      setProgress({ done: 0, total: sizes.length * slides.length, label: 'Starting…' })
      const blob = await exportZip(project, sizes, lookup, setProgress)
      downloadBlob(blob, `${slugify(project.name)}-store-screenshots.zip`)
      setExportOpen(false)
      setToast({ text: 'ZIP downloaded' })
    } catch (err) {
      setToast({ text: `Export failed: ${err instanceof Error ? err.message : String(err)}` })
    } finally {
      setProgress(null)
    }
  }

  // Keyboard shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || document.querySelector('dialog[open]')) return
      const mod = e.metaKey || e.ctrlKey
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const dir = e.key === 'ArrowRight' ? 1 : -1
        if (e.altKey) moveSlide(selected, selected + dir)
        else setSelected((i) => Math.max(0, Math.min(slides.length - 1, i + dir)))
        e.preventDefault()
      } else if (mod && e.key.toLowerCase() === 'd') {
        duplicateSlide(selected)
        e.preventDefault()
      } else if (mod && e.key.toLowerCase() === 'z') {
        if (removed) {
          undoRemove()
          e.preventDefault()
        }
      } else if (!mod && (e.key === 'Delete' || e.key === 'Backspace')) {
        removeSlide(selected)
        e.preventDefault()
      } else if (!mod && e.key.toLowerCase() === 'a') {
        fileInput.current?.click()
      } else if (!mod && e.key.toLowerCase() === 'e') {
        setExportOpen(true)
      } else if (e.key === '?') {
        setHelpOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selected, slides.length, removed, moveSlide, duplicateSlide, removeSlide, undoRemove])

  // Keep the selected slide visible.
  useEffect(() => {
    stripRef.current?.querySelector<HTMLElement>(`[data-index="${selected}"]`)?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'nearest',
    })
  }, [selected])

  // Paste and drop images anywhere.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = imageFiles(e.clipboardData?.files)
      if (files.length) {
        e.preventDefault()
        addSlidesFromFiles(files)
      }
    }
    const onDragOver = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) {
        e.preventDefault()
        setDragging(true)
      }
    }
    const onDragLeave = (e: DragEvent) => {
      if (!e.relatedTarget) setDragging(false)
    }
    const onDrop = (e: DragEvent) => {
      e.preventDefault()
      setDragging(false)
      addSlidesFromFiles(imageFiles(e.dataTransfer?.files))
    }
    window.addEventListener('paste', onPaste)
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('dragleave', onDragLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('paste', onPaste)
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('dragleave', onDragLeave)
      window.removeEventListener('drop', onDrop)
    }
  }, [addSlidesFromFiles])

  const toggleSize = (id: string) =>
    setProject((p) => ({
      ...p,
      exportSizeIds: p.exportSizeIds.includes(id) ? p.exportSizeIds.filter((x) => x !== id) : [...p.exportSizeIds, id],
    }))

  return (
    <div className={`app ${dragging ? 'dragging' : ''}`}>
      <header className="topbar">
        <div className="brand">
          <span className="logo" aria-hidden>
            ▣
          </span>
          <div>
            <h1>Store Screenshot Framer</h1>
            <input
              className="project-name"
              aria-label="Project name"
              value={project.name}
              onChange={(e) => setProject((p) => ({ ...p, name: e.target.value }))}
            />
          </div>
        </div>
        <div className="toolbar">
          <button type="button" onClick={() => fileInput.current?.click()}>
            + Add screenshots <kbd>A</kbd>
          </button>
          <label className="select">
            <span>Preview</span>
            <select
              value={project.previewSizeId}
              onChange={(e) => setProject((p) => ({ ...p, previewSizeId: e.target.value }))}
            >
              {STORE_SIZES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.store === 'apple' ? 'App Store' : 'Play'} · {s.label} ({s.width}×{s.height})
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="ghost" onClick={loadSample}>
            Load sample
          </button>
          <button type="button" className="ghost" onClick={newProject}>
            New
          </button>
          <button type="button" className="ghost" aria-label="Keyboard shortcuts" onClick={() => setHelpOpen(true)}>
            ?
          </button>
          <button type="button" className="primary" onClick={() => setExportOpen(true)} disabled={!slides.length}>
            Export ZIP <kbd>E</kbd>
          </button>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple
          hidden
          onChange={(e) => {
            addSlidesFromFiles(imageFiles(e.target.files))
            e.target.value = ''
          }}
        />
      </header>

      <main className="workspace">
        <section className="stage" aria-label="Slides">
          {!ready ? (
            <p className="muted center">Loading…</p>
          ) : slides.length === 0 ? (
            <button type="button" className="dropzone" onClick={() => fileInput.current?.click()}>
              <strong>Drop raw screenshots here</strong>
              <span>PNG or JPG · each one becomes a slide · or press A / paste with ⌘V</span>
            </button>
          ) : (
            <div className="strip" ref={stripRef} role="listbox" aria-label="Slides" aria-orientation="horizontal">
              {slides.map((s, i) => (
                <div
                  key={s.id}
                  data-index={i}
                  className={`slide-card ${i === selected ? 'selected' : ''}`}
                  role="option"
                  aria-selected={i === selected}
                  tabIndex={i === selected ? 0 : -1}
                  onClick={() => setSelected(i)}
                  onFocus={() => setSelected(i)}
                >
                  <SlideCanvas slide={s} size={previewSize} images={lookup} imagesVersion={imagesVersion} height={520} />
                  <div className="slide-meta">
                    <span className="num">{i + 1}</span>
                    <div className="slide-actions">
                      <button type="button" className="icon" aria-label={`Move slide ${i + 1} left`} disabled={i === 0} onClick={(e) => { e.stopPropagation(); moveSlide(i, i - 1) }}>
                        ←
                      </button>
                      <button type="button" className="icon" aria-label={`Move slide ${i + 1} right`} disabled={i === slides.length - 1} onClick={(e) => { e.stopPropagation(); moveSlide(i, i + 1) }}>
                        →
                      </button>
                      <button type="button" className="icon" aria-label={`Duplicate slide ${i + 1}`} onClick={(e) => { e.stopPropagation(); duplicateSlide(i) }}>
                        ⧉
                      </button>
                      <button type="button" className="icon danger" aria-label={`Remove slide ${i + 1}`} onClick={(e) => { e.stopPropagation(); removeSlide(i) }}>
                        ✕
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              <button
                type="button"
                className="add-card"
                style={{ height: 520, width: Math.round((520 * previewSize.width) / previewSize.height) }}
                onClick={() => fileInput.current?.click()}
              >
                <span aria-hidden>+</span>
                Add screenshots
              </button>
            </div>
          )}
          <p className="footnote">
            Previewing at {previewSize.width}×{previewSize.height}. Everything is rendered and stored in this browser; no
            image is uploaded anywhere.{saveFailed && ' ⚠ Could not save to localStorage.'}
          </p>
        </section>

        {current && (
          <Inspector
            key={current.id}
            slide={current}
            index={selected}
            thumbs={thumbs}
            onChange={(patch) => updateSlide(current.id, patch)}
            onImage={setImageSlot}
            onApplyToAll={applyToAll}
          />
        )}
      </main>

      {dragging && (
        <div className="drop-overlay" aria-hidden>
          Drop to add slides
        </div>
      )}

      {toast && (
        <div className="toast" role="status">
          {toast.text}
          {toast.undo && removed && (
            <button type="button" onClick={undoRemove}>
              Undo
            </button>
          )}
        </div>
      )}

      <ExportDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        selected={project.exportSizeIds}
        onToggle={toggleSize}
        slideCount={slides.length}
        progress={progress}
        onExport={runExport}
      />
      <ShortcutsDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  )
}
