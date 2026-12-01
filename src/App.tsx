import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ExportDialog,
  LanguagesDialog,
  ShortcutsDialog,
} from "./components/Dialogs";
import {
  Inspector,
  type ApplyField,
  type ImageSlot,
} from "./components/Inspector";
import { SlideCanvas } from "./components/SlideCanvas";
import { StorePreviewDialog } from "./components/StorePreview";
import { checkProject } from "./lib/checks";
import { captionsToCsv, importCaptionsCsv } from "./lib/csv";
import { downloadBlob, exportZip, type ExportProgress } from "./lib/export";
import {
  CUSTOM_FONT_ID,
  FONT_FILE_RE,
  loadFont,
  MAX_FONT_BYTES,
  registerCustomFont,
  textStyle,
} from "./lib/fonts";
import {
  collectGarbage,
  deleteImage,
  getImage,
  putImage,
} from "./lib/imageStore";
import {
  emptyProject,
  loadProject,
  newSlide,
  referencedBlobIds,
  referencedImageIds,
  saveProject,
  slugify,
  uid,
} from "./lib/project";
import {
  addLocale,
  isRtl,
  localeLabel,
  localizedSlide,
  makeMainLocale,
  primaryLocale,
  removeLocale,
} from "./lib/locales";
import { canvasMeasure } from "./lib/render";
import {
  openProjectFile,
  PROJECT_FILE_ACCEPT,
  PROJECT_FILE_EXT,
  saveProjectFile,
} from "./lib/projectFile";
import { buildSampleProject } from "./lib/sample";
import { getSize, STORE_SIZES } from "./lib/sizes";
import type { Panorama, Project, Slide } from "./lib/types";

interface LoadedImage {
  bitmap: ImageBitmap;
  url: string;
}

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement &&
  (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));

const imageFiles = (list: FileList | File[] | null | undefined) =>
  [...(list ?? [])].filter((f) => /^image\/(png|jpe?g|webp)$/.test(f.type));

export default function App() {
  const [project, setProject] = useState<Project>(emptyProject);
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState(0);
  const [images] = useState(() => new Map<string, LoadedImage>());
  const [imagesVersion, setImagesVersion] = useState(0);
  const [fontsVersion, setFontsVersion] = useState(0);
  const [exportOpen, setExportOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [languagesOpen, setLanguagesOpen] = useState(false);
  const [storeOpen, setStoreOpen] = useState(false);
  const projectFileInput = useRef<HTMLInputElement>(null);
  const projectMenu = useRef<HTMLDetailsElement>(null);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [toast, setToast] = useState<{ text: string; undo?: boolean } | null>(
    null,
  );
  const [removed, setRemoved] = useState<{
    slide: Slide;
    index: number;
  } | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);

  const lookup = useMemo(
    () => ({ get: (id: string) => images.get(id)?.bitmap }),
    [images],
  );

  const thumbs = new Map<string, string>();
  if (imagesVersion >= 0) images.forEach((v, k) => thumbs.set(k, v.url));

  const loadBlob = useCallback(
    async (id: string, blob: Blob) => {
      const bitmap = await createImageBitmap(blob);
      images.set(id, { bitmap, url: URL.createObjectURL(blob) });
      setImagesVersion((v) => v + 1);
    },
    [images],
  );

  const addImage = useCallback(
    async (blob: Blob) => {
      const id = uid();
      await putImage(id, blob);
      await loadBlob(id, blob);
      return id;
    },
    [loadBlob],
  );

  const loadSample = useCallback(async () => {
    const { project: p, images: blobs } = await buildSampleProject();
    await Promise.all(
      [...blobs].map(([id, b]) => putImage(id, b).then(() => loadBlob(id, b))),
    );
    setProject(p);
    setSelected(0);
  }, [loadBlob]);

  // Boot: restore the saved project, or show the sample on first visit.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = loadProject();
      if (saved) {
        const ids = referencedImageIds(saved);
        await Promise.all(
          [...ids].map(async (id) => {
            const blob = await getImage(id).catch(() => undefined);
            if (blob) await loadBlob(id, blob).catch(() => undefined);
          }),
        );
        if (saved.font.customId) {
          const blob = await getImage(saved.font.customId).catch(
            () => undefined,
          );
          if (blob)
            await registerCustomFont(saved.font.customId, blob).catch(
              () => undefined,
            );
        }
        if (cancelled) return;
        setProject(saved);
        collectGarbage(referencedBlobIds(saved));
      } else {
        await loadSample();
      }
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [loadBlob, loadSample]);

  
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => setSaveFailed(!saveProject(project)), 250);
    return () => clearTimeout(t);
  }, [project, ready]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const slides = project.slides;
  const current = slides[Math.min(selected, slides.length - 1)];
  const previewSize = getSize(project.previewSizeId) ?? STORE_SIZES[0];
  const primary = primaryLocale(project);
  const locale = project.activeLocale;
  const style = useMemo(() => textStyle(project.font), [project.font]);
  // Every caption in every language: the font files covering these characters must be loaded.
  const captionText = useMemo(
    () =>
      slides
        .flatMap((s) => [
          s.title,
          s.subtitle,
          ...Object.values(s.translations).flatMap((t) => [
            t.title,
            t.subtitle,
          ]),
        ])
        .join(" "),
    [slides],
  );
  useEffect(() => {
    loadFont(style, captionText).then((changed) => {
      if (changed) setFontsVersion((v) => v + 1);
    });
  }, [style, captionText]);
  useEffect(() => {
    // Redraw whenever any font finishes loading (e.g. a new subset for a new language).
    const bump = () => setFontsVersion((v) => v + 1);
    document.fonts?.addEventListener("loadingdone", bump);
    return () => document.fonts?.removeEventListener("loadingdone", bump);
  }, []);

  const setFont = (id: string) =>
    setProject((p) => ({ ...p, font: { ...p.font, id } }));

  const uploadFont = async (file: File) => {
    if (!FONT_FILE_RE.test(file.name)) {
      setToast({ text: "Choose a .ttf, .otf, .woff or .woff2 font file" });
      return;
    }
    if (file.size > MAX_FONT_BYTES) {
      setToast({ text: "That font file is over 15 MB" });
      return;
    }
    const id = uid();
    try {
      await registerCustomFont(id, file);
      await putImage(id, file);
    } catch {
      deleteImage(id).catch(() => undefined);
      setToast({ text: `Couldn't read ${file.name} as a font` });
      return;
    }
    setProject((p) => ({
      ...p,
      font: {
        id: CUSTOM_FONT_ID,
        customId: id,
        customName: file.name.replace(FONT_FILE_RE, ""),
      },
    }));
    setFontsVersion((v) => v + 1);
    setToast({ text: `Using ${file.name} for captions` });
  };

  const previewSlides = useMemo(
    () => slides.map((s) => localizedSlide(s, locale, primary)),
    [slides, locale, primary],
  );
  const panoramaSlices = useMemo(
    () =>
      slides.map((_, index) => ({
        panorama: project.panorama,
        index,
        count: slides.length,
      })),
    [slides, project.panorama],
  );
  const exportSizes = useMemo(
    () => STORE_SIZES.filter((s) => project.exportSizeIds.includes(s.id)),
    [project.exportSizeIds],
  );

  // Pre-export check: only computed while the export dialog is open.
  const issues = useMemo(() => {
    // imagesVersion bumps when an image finishes loading (the Map itself is mutated in place);
    // fontsVersion when the caption font has loaded, so text is measured in the real font.
    if (!exportOpen || imagesVersion < 0 || fontsVersion < 0) return [];
    const ctx = document.createElement("canvas").getContext("2d");
    if (!ctx) return [];
    return checkProject({
      project,
      sizes: exportSizes,
      style,
      measure: canvasMeasure(ctx, style.stack),
      imageSize: (id) => {
        const b = images.get(id)?.bitmap;
        return b ? { w: b.width, h: b.height } : undefined;
      },
    });
  }, [
    exportOpen,
    project,
    exportSizes,
    images,
    imagesVersion,
    style,
    fontsVersion,
  ]);

  const downloadCsv = () =>
    downloadBlob(
      new Blob([captionsToCsv(project)], { type: "text/csv;charset=utf-8" }),
      `${slugify(project.name)}-captions.csv`,
    );

  const importCsv = async (file: File) => {
    try {
      const result = importCaptionsCsv(project, await file.text());
      setProject(result.project);
      const added = result.addedLocales.length
        ? `, added ${result.addedLocales.map(localeLabel).join(", ")}`
        : "";
      const warn = result.warnings.length
        ? ` · ${result.warnings.length} row${result.warnings.length === 1 ? "" : "s"} skipped (${result.warnings[0]})`
        : "";
      setToast({
        text: `Imported ${result.updated} caption${result.updated === 1 ? "" : "s"}${added}${warn}`,
      });
    } catch (err) {
      setToast({
        text: `Import failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  };

  const updateSlide = useCallback((id: string, patch: Partial<Slide>) => {
    setProject((p) => ({
      ...p,
      slides: p.slides.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  }, []);

  const addSlidesFromFiles = useCallback(
    async (files: File[]) => {
      if (!files.length) return;
      const ids = await Promise.all(files.map(addImage));
      setProject((p) => {
        const template = p.slides[Math.min(selected, p.slides.length - 1)];
        const made = ids.map((screenshotId) =>
          newSlide(
            template
              ? {
                  background: { ...template.background },
                  frame: template.frame,
                  frameStyle: template.frameStyle,
                  layout:
                    template.layout === "two-devices"
                      ? "caption-top"
                      : template.layout,
                  textColor: template.textColor,
                  highlightColor: template.highlightColor,
                  screenshotId,
                }
              : { screenshotId },
          ),
        );
        setSelected(p.slides.length);
        return { ...p, slides: [...p.slides, ...made] };
      });
      setToast({
        text: `Added ${files.length} slide${files.length === 1 ? "" : "s"}`,
      });
    },
    [addImage, selected],
  );

  const setImageSlot = async (slot: ImageSlot, file: File) => {
    if (!current) return;
    const id = await addImage(file);
    if (slot === "screenshot") updateSlide(current.id, { screenshotId: id });
    else if (slot === "secondary")
      updateSlide(current.id, { secondaryScreenshotId: id });
    else if (slot === "panorama")
      setProject((p) => ({
        ...p,
        panorama: { ...p.panorama, kind: "image", imageId: id },
      }));
    else
      updateSlide(current.id, {
        background: { ...current.background, kind: "image", imageId: id },
      });
  };

  const setPanorama = (patch: Partial<Panorama>) =>
    setProject((p) => ({ ...p, panorama: { ...p.panorama, ...patch } }));

  const panoramaOnAll = () => {
    setProject((p) => ({
      ...p,
      slides: p.slides.map((s) => ({
        ...s,
        background: { ...s.background, kind: "panorama" },
      })),
    }));
    setToast({ text: "Panorama background on all slides" });
  };

  const applyToAll = (field: ApplyField) => {
    if (!current) return;
    setProject((p) => ({
      ...p,
      slides: p.slides.map((s) => {
        if (field === "background")
          return { ...s, background: { ...current.background } };
        if (field === "frame")
          return { ...s, frame: current.frame, frameStyle: current.frameStyle };
        if (field === "textColor")
          return {
            ...s,
            textColor: current.textColor,
            highlightColor: current.highlightColor,
          };
        return { ...s, [field]: current[field] };
      }),
    }));
    setToast({
      text: `Applied ${field === "textColor" ? "text colours" : field} to all slides`,
    });
  };

  const moveSlide = useCallback((from: number, to: number) => {
    setProject((p) => {
      if (to < 0 || to >= p.slides.length) return p;
      const next = [...p.slides];
      const [s] = next.splice(from, 1);
      next.splice(to, 0, s);
      return { ...p, slides: next };
    });
    setSelected(to);
  }, []);

  const duplicateSlide = useCallback((index: number) => {
    setProject((p) => {
      const s = p.slides[index];
      if (!s) return p;
      const next = [...p.slides];
      next.splice(index + 1, 0, {
        ...s,
        id: uid(),
        background: { ...s.background },
        translations: { ...s.translations },
      });
      return { ...p, slides: next };
    });
    setSelected(index + 1);
  }, []);

  const removeSlide = useCallback(
    (index: number) => {
      const s = slides[index];
      if (!s) return;
      setRemoved({ slide: s, index });
      setProject((p) => ({
        ...p,
        slides: p.slides.filter((_, i) => i !== index),
      }));
      setSelected(Math.max(0, Math.min(index, slides.length - 2)));
      setToast({ text: `Removed slide ${index + 1}`, undo: true });
    },
    [slides],
  );

  const undoRemove = useCallback(() => {
    if (!removed) return;
    setProject((p) => {
      const next = [...p.slides];
      next.splice(removed.index, 0, removed.slide);
      return { ...p, slides: next };
    });
    setSelected(removed.index);
    setRemoved(null);
    setToast(null);
  }, [removed]);

  const closeMenu = () => projectMenu.current?.removeAttribute("open");

  const saveFile = async () => {
    closeMenu();
    try {
      if (!project.slides.length) return;
      const { file, missing } = await saveProjectFile(project, (id) =>
        getImage(id).catch(() => undefined),
      );
      downloadBlob(file, `${slugify(project.name)}${PROJECT_FILE_EXT}`);
      setToast({
        text: missing.length
          ? `Project saved, but ${missing.length} image${missing.length === 1 ? " was" : "s were"} missing from this browser`
          : "Project saved. Open it here or in any browser with Project → Open",
      });
    } catch (err) {
      setToast({
        text: `Save failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  };

  const openFile = async (file: File) => {
    try {
      const opened = await openProjectFile(file);
      if (
        slides.length &&
        !confirm(
          `Open "${opened.project.name}"? It replaces the current project. Save the current one first if you want to keep it.`,
        )
      )
        return;
      for (const [id, blob] of opened.blobs) {
        await putImage(id, blob);
        if (id === opened.project.font.customId)
          await registerCustomFont(id, blob).catch(() => undefined);
        else await loadBlob(id, blob).catch(() => undefined);
      }
      setProject(opened.project);
      setSelected(0);
      setToast({
        text: opened.missing.length
          ? `Opened "${opened.project.name}"; ${opened.missing.length} file${opened.missing.length === 1 ? " was" : "s were"} missing`
          : `Opened "${opened.project.name}"`,
      });
    } catch (err) {
      setToast({
        text: `Couldn't open ${file.name}: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  };

  const newProject = () => {
    if (
      slides.length &&
      !confirm("Start a new empty project? The current slides will be removed.")
    )
      return;
    setProject(emptyProject());
    setSelected(0);
    collectGarbage(new Set());
  };

  const runExport = async () => {
    const sizes = exportSizes;
    if (!sizes.length || !slides.length) return;
    try {
      setProgress({
        done: 0,
        total: sizes.length * slides.length * project.locales.length,
        label: "Starting…",
      });
      await loadFont(style, captionText);
      const blob = await exportZip(project, sizes, lookup, setProgress);
      downloadBlob(blob, `${slugify(project.name)}-store-screenshots.zip`);
      setExportOpen(false);
      setToast({ text: "ZIP downloaded" });
    } catch (err) {
      setToast({
        text: `Export failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setProgress(null);
    }
  };

  // ⌘S / ⌘O work even while typing, so the browser's own Save and Open dialogs never appear.
  const saveFileRef = useRef(saveFile);
  useEffect(() => {
    saveFileRef.current = saveFile;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
      const key = e.key.toLowerCase();
      if (key !== "s" && key !== "o") return;
      e.preventDefault();
      if (document.querySelector("dialog[open]")) return;
      if (key === "s") saveFileRef.current();
      else projectFileInput.current?.click();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Keyboard shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || document.querySelector("dialog[open]")) return;
      const mod = e.metaKey || e.ctrlKey;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        const dir = e.key === "ArrowRight" ? 1 : -1;
        if (e.altKey) moveSlide(selected, selected + dir);
        else
          setSelected((i) => Math.max(0, Math.min(slides.length - 1, i + dir)));
        e.preventDefault();
      } else if (mod && e.key.toLowerCase() === "d") {
        duplicateSlide(selected);
        e.preventDefault();
      } else if (mod && e.key.toLowerCase() === "z") {
        if (removed) {
          undoRemove();
          e.preventDefault();
        }
      } else if (!mod && (e.key === "Delete" || e.key === "Backspace")) {
        removeSlide(selected);
        e.preventDefault();
      } else if (!mod && e.key.toLowerCase() === "a") {
        fileInput.current?.click();
      } else if (!mod && e.key.toLowerCase() === "e") {
        setExportOpen(true);
      } else if (!mod && e.key.toLowerCase() === "l") {
        setLanguagesOpen(true);
      } else if (!mod && e.key.toLowerCase() === "p") {
        setStoreOpen(true);
      } else if (e.key === "?") {
        setHelpOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    selected,
    slides.length,
    removed,
    moveSlide,
    duplicateSlide,
    removeSlide,
    undoRemove,
  ]);

  // Keep the selected slide visible.
  useEffect(() => {
    stripRef.current
      ?.querySelector<HTMLElement>(`[data-index="${selected}"]`)
      ?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "nearest",
      });
  }, [selected]);

  // Paste and drop images anywhere.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = imageFiles(e.clipboardData?.files);
      if (files.length) {
        e.preventDefault();
        addSlidesFromFiles(files);
      }
    };
    const onDragOver = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes("Files")) {
        e.preventDefault();
        setDragging(true);
      }
    };
    const onDragLeave = (e: DragEvent) => {
      if (!e.relatedTarget) setDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      setDragging(false);
      addSlidesFromFiles(imageFiles(e.dataTransfer?.files));
    };
    window.addEventListener("paste", onPaste);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [addSlidesFromFiles]);

  const toggleSize = (id: string) =>
    setProject((p) => ({
      ...p,
      exportSizeIds: p.exportSizeIds.includes(id)
        ? p.exportSizeIds.filter((x) => x !== id)
        : [...p.exportSizeIds, id],
    }));

  return (
    <div className={`app ${dragging ? "dragging" : ""}`}>
      <header className="topbar">
        <div className="brand">
          <span className="logo" aria-hidden>
            ▣
          </span>
          <div>
            <h1>StoreShots</h1>
            <input
              className="project-name"
              aria-label="Project name"
              value={project.name}
              onChange={(e) =>
                setProject((p) => ({ ...p, name: e.target.value }))
              }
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
              onChange={(e) =>
                setProject((p) => ({ ...p, previewSizeId: e.target.value }))
              }
            >
              {STORE_SIZES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.store === "apple" ? "App Store" : "Play"} · {s.label} (
                  {s.width}×{s.height})
                </option>
              ))}
            </select>
          </label>
          <label className="select">
            <span>Language</span>
            <select
              value={locale}
              onChange={(e) => {
                if (e.target.value === "__manage") setLanguagesOpen(true);
                else
                  setProject((p) => ({ ...p, activeLocale: e.target.value }));
              }}
            >
              {project.locales.map((code) => (
                <option key={code} value={code}>
                  {localeLabel(code)}
                  {code === primary ? " (main)" : ""}
                </option>
              ))}
              <option value="__manage">Add or manage languages…</option>
            </select>
          </label>
          <details className="menu" ref={projectMenu}>
            <summary className="ghost">Project</summary>
            <div className="menu-items" role="menu">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeMenu();
                  newProject();
                }}
              >
                New
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeMenu();
                  projectFileInput.current?.click();
                }}
              >
                Open project file… <kbd>⌘O</kbd>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={saveFile}
                disabled={!slides.length}
              >
                Save project file <kbd>⌘S</kbd>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeMenu();
                  loadSample();
                }}
              >
                Load sample
              </button>
            </div>
          </details>
          <button
            type="button"
            className="ghost"
            onClick={() => setStoreOpen(true)}
            disabled={!slides.length}
          >
            Store preview <kbd>P</kbd>
          </button>
          <button
            type="button"
            className="ghost"
            aria-label="Keyboard shortcuts"
            onClick={() => setHelpOpen(true)}
          >
            ?
          </button>
          <button
            type="button"
            className="primary"
            onClick={() => setExportOpen(true)}
            disabled={!slides.length}
          >
            Export ZIP <kbd>E</kbd>
          </button>
        </div>
        <input
          ref={projectFileInput}
          type="file"
          accept={PROJECT_FILE_ACCEPT}
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) openFile(f);
            e.target.value = "";
          }}
        />
        <input
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple
          hidden
          onChange={(e) => {
            addSlidesFromFiles(imageFiles(e.target.files));
            e.target.value = "";
          }}
        />
      </header>

      <main className="workspace">
        <section className="stage" aria-label="Slides">
          {!ready ? (
            <p className="muted center">Loading…</p>
          ) : slides.length === 0 ? (
            <button
              type="button"
              className="dropzone"
              onClick={() => fileInput.current?.click()}
            >
              <strong>Drop raw screenshots here</strong>
              <span>
                PNG or JPG · each one becomes a slide · or press A / paste with
                ⌘V
              </span>
            </button>
          ) : (
            <div
              className="strip"
              ref={stripRef}
              role="listbox"
              aria-label="Slides"
              aria-orientation="horizontal"
            >
              {previewSlides.map((s, i) => (
                <div
                  key={s.id}
                  data-index={i}
                  className={`slide-card ${i === selected ? "selected" : ""}`}
                  role="option"
                  aria-selected={i === selected}
                  tabIndex={i === selected ? 0 : -1}
                  onClick={() => setSelected(i)}
                  onFocus={() => setSelected(i)}
                >
                  <SlideCanvas
                    slide={s}
                    size={previewSize}
                    images={lookup}
                    imagesVersion={imagesVersion}
                    height={520}
                    rtl={isRtl(locale)}
                    text={style}
                    fontsVersion={fontsVersion}
                    panorama={panoramaSlices[i]}
                  />
                  <div className="slide-meta">
                    <span className="num">{i + 1}</span>
                    <div className="slide-actions">
                      <button
                        type="button"
                        className="icon"
                        aria-label={`Move slide ${i + 1} left`}
                        disabled={i === 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          moveSlide(i, i - 1);
                        }}
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        className="icon"
                        aria-label={`Move slide ${i + 1} right`}
                        disabled={i === slides.length - 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          moveSlide(i, i + 1);
                        }}
                      >
                        →
                      </button>
                      <button
                        type="button"
                        className="icon"
                        aria-label={`Duplicate slide ${i + 1}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          duplicateSlide(i);
                        }}
                      >
                        ⧉
                      </button>
                      <button
                        type="button"
                        className="icon danger"
                        aria-label={`Remove slide ${i + 1}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          removeSlide(i);
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              <button
                type="button"
                className="add-card"
                style={{
                  height: 520,
                  width: Math.round(
                    (520 * previewSize.width) / previewSize.height,
                  ),
                }}
                onClick={() => fileInput.current?.click()}
              >
                <span aria-hidden>+</span>
                Add screenshots
              </button>
            </div>
          )}
          <p className="footnote">
            Previewing {localeLabel(locale)} at {previewSize.width}×
            {previewSize.height}. Everything is rendered and stored in this
            browser; no image is uploaded anywhere.
            {saveFailed && " ⚠ Could not save to localStorage."}
          </p>
        </section>

        {current && (
          <Inspector
            key={current.id}
            slide={current}
            index={selected}
            locale={locale}
            primary={primary}
            font={project.font}
            onFont={setFont}
            onFontFile={uploadFont}
            panorama={project.panorama}
            onPanorama={setPanorama}
            onPanoramaAll={panoramaOnAll}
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
        locales={project.locales}
        issues={issues}
        onSelectSlide={(i) => {
          setSelected(i);
          setExportOpen(false);
        }}
        progress={progress}
        onExport={runExport}
      />
      <LanguagesDialog
        open={languagesOpen}
        onClose={() => setLanguagesOpen(false)}
        locales={project.locales}
        onAdd={(code) => setProject((p) => addLocale(p, code))}
        onRemove={(code) => {
          if (
            slides.some(
              (s) =>
                s.translations[code]?.title || s.translations[code]?.subtitle,
            ) &&
            !confirm(`Remove ${localeLabel(code)} and its captions?`)
          )
            return;
          setProject((p) => removeLocale(p, code));
        }}
        onMakeMain={(code) => setProject((p) => makeMainLocale(p, code))}
        onDownloadCsv={downloadCsv}
        onImportCsv={importCsv}
      />
      <StorePreviewDialog
        open={storeOpen}
        onClose={() => setStoreOpen(false)}
        appName={project.name}
        slides={previewSlides}
        panoramas={panoramaSlices}
        appleSize={getSize("apple-iphone-6.3") ?? STORE_SIZES[0]}
        googleSize={getSize("google-phone") ?? STORE_SIZES[0]}
        images={lookup}
        imagesVersion={imagesVersion}
        fontsVersion={fontsVersion}
        text={style}
        rtl={isRtl(locale)}
      />
      <ShortcutsDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
