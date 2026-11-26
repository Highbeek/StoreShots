/**
 * Image blobs live in IndexedDB (localStorage's ~5 MB quota can't hold real screenshots).
 * The project JSON itself lives in localStorage and refers to images by id.
 * Nothing here ever leaves the browser.
 */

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

/** Deletes every stored image that isn't in `keep`. */
export async function collectGarbage(keep: Set<string>) {
  try {
    const ids = await listImageIds()
    await Promise.all(ids.filter((id) => !keep.has(id)).map(deleteImage))
  } catch {
    /* best effort */
  }
}
