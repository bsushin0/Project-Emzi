// Recordings are kept in this browser's IndexedDB, keyed by session id. They never leave the device.
const DB = "emzi-audio"
const STORE = "recordings"

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE))
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export const saveAudio = (id: string, blob: Blob) => run("readwrite", (s) => s.put(blob, id)).catch(() => undefined)
export const loadAudio = (id: string) => run<Blob | undefined>("readonly", (s) => s.get(id)).catch(() => undefined)
export const deleteAudio = (id: string) => run("readwrite", (s) => s.delete(id)).catch(() => undefined)
