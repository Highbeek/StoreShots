/**
 * Image blobs live in IndexedDB (localStorage's ~5 MB quota can't hold real screenshots).
 * The project JSON itself lives in localStorage and refers to images by id.
 * Nothing here ever leaves the browser.
 */

/** Kept from the app's earlier name so existing stored images are still found. */
const DB_NAME = 'store-screenshot-framer'
const STORE = 'images'

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => req.result.createObjectStore(STORE)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  }
  return dbPromise
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const req = fn(db.transaction(STORE, mode).objectStore(STORE))
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      }),
  )
}

export const putImage = (id: string, blob: Blob) => tx('readwrite', (s) => s.put(blob, id)).then(() => undefined)
export const getImage = (id: string) => tx<Blob | undefined>('readonly', (s) => s.get(id))
export const deleteImage = (id: string) => tx('readwrite', (s) => s.delete(id)).then(() => undefined)
export const listImageIds = () => tx<IDBValidKey[]>('readonly', (s) => s.getAllKeys()).then((k) => k.map(String))

/*
 * Other open tabs of the app share this storage but may have a different project in memory.
 * Cleanup must not delete their images, so it is skipped while another tab answers.
 */
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('store-screenshot-framer:tabs') : null
channel?.addEventListener('message', (e) => {
  if (e.data === 'ping') channel.postMessage('pong')
})

/** True if another tab of the app answers within `timeoutMs`. Assumes one may be open if it can't tell. */
export function otherTabOpen(timeoutMs = 250): Promise<boolean> {
  if (!channel) return Promise.resolve(true)
  return new Promise((resolve) => {
    const onMessage = (e: MessageEvent) => {
      if (e.data !== 'pong') return
      clearTimeout(timer)
      channel.removeEventListener('message', onMessage)
      resolve(true)
    }
    const timer = setTimeout(() => {
      channel.removeEventListener('message', onMessage)
      resolve(false)
    }, timeoutMs)
    channel.addEventListener('message', onMessage)
    channel.postMessage('ping')
  })
}

/**
 * Deletes every stored blob that isn't in `keep`. Skipped while another tab of the app is open,
 * because that tab's project may use blobs this one doesn't know about.
 */
export async function collectGarbage(keep: Set<string>) {
  try {
    if (await otherTabOpen()) return
    const ids = await listImageIds()
    await Promise.all(ids.filter((id) => !keep.has(id)).map(deleteImage))
  } catch {
    /* best effort */
  }
}
