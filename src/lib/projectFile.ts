import JSZip from 'jszip'
import { normalizeProject, referencedBlobIds } from './project'
import type { Project } from './types'

/**
 * A project file holds everything needed to continue on another computer: the project
 * and every image and font it uses. It is a ZIP with its own extension, so browsers
 * (Safari in particular) don't unpack it on download.
 *
 *   project.json   { format, version, project, blobs: { [id]: { path, type } } }
 *   blobs/<id>     the raw image and font files
 */
export const PROJECT_FILE_EXT = '.storeshots'
/** `.storeframer` is the extension used before the app was renamed StoreShots. */
export const PROJECT_FILE_ACCEPT = `${PROJECT_FILE_EXT},.storeframer,.zip`
/** Internal format id, kept from the app's earlier name so older project files still open. */
const FORMAT = 'store-screenshot-framer'
const VERSION = 1

interface Manifest {
  format: string
  version: number
  project: unknown
  blobs: Record<string, { path: string; type: string }>
}

export async function saveProjectFile(
  project: Project,
  getBlob: (id: string) => Promise<Blob | undefined>,
): Promise<{ file: Blob; missing: string[] }> {
  const zip = new JSZip()
  const blobs: Manifest['blobs'] = {}
  const missing: string[] = []
  for (const id of referencedBlobIds(project)) {
    const blob = await getBlob(id)
    if (!blob) {
      missing.push(id)
      continue
    }
    const path = `blobs/${id}`
    // Images are already compressed; storing is faster and no larger.
    zip.file(path, blob, { compression: 'STORE' })
    blobs[id] = { path, type: blob.type }
  }
  const manifest: Manifest = { format: FORMAT, version: VERSION, project, blobs }
  zip.file('project.json', JSON.stringify(manifest, null, 2))
  return { file: await zip.generateAsync({ type: 'blob', mimeType: 'application/zip' }), missing }
}

export interface OpenedProject {
  project: Project
  blobs: Map<string, Blob>
  /** Referenced ids whose files weren't in the archive. */
  missing: string[]
}

export async function openProjectFile(data: Blob | ArrayBuffer): Promise<OpenedProject> {
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(data)
  } catch {
    throw new Error('This is not a project file.')
  }
  const entry = zip.file('project.json')
  if (!entry) throw new Error('This is not a project file (no project.json inside).')
  let manifest: Partial<Manifest>
  try {
    manifest = JSON.parse(await entry.async('string'))
  } catch {
    throw new Error('The project file is damaged (project.json is not valid JSON).')
  }
  if (manifest.format !== FORMAT) throw new Error('This file was not saved by StoreShots.')
  if (typeof manifest.version !== 'number' || manifest.version > VERSION) {
    throw new Error('This project file was saved by a newer version of the app.')
  }
  const project = normalizeProject(manifest.project)
  const blobs = new Map<string, Blob>()
  const missing: string[] = []
  const table = manifest.blobs && typeof manifest.blobs === 'object' ? manifest.blobs : {}
  for (const id of referencedBlobIds(project)) {
    const info = table[id]
    const file = info && typeof info.path === 'string' ? zip.file(info.path) : null
    if (!file) {
      missing.push(id)
      continue
    }
    const type = typeof info.type === 'string' ? info.type : ''
    blobs.set(id, new Blob([await file.async('arraybuffer')], { type }))
  }
  return { project, blobs, missing }
}
