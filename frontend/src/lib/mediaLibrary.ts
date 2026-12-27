import { mediaUrl } from './format'

const DB_NAME = 'rf_house_media'
const STORE = 'uploads'
const CHANGE_EVENT = 'rf-media'

export type MediaSource = 'upload' | 'menu' | 'category' | 'design'

export type LibraryItem = {
  id: string
  name: string
  url: string
  source: MediaSource
  createdAt?: string
}

type StoredUpload = {
  id: string
  name: string
  type: string
  blob: Blob
  createdAt: string
}

function openDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Could not open media library'))
  })
}

function runStore<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>) {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode)
        const request = work(tx.objectStore(STORE))
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error ?? new Error('Media library request failed'))
        tx.oncomplete = () => db.close()
      }),
  )
}

function notifyMediaChange() {
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

export function onMediaChange(listener: () => void) {
  window.addEventListener(CHANGE_EVENT, listener)
  return () => window.removeEventListener(CHANGE_EVENT, listener)
}

export function proxiedMediaUrl(url?: string) {
  const resolved = mediaUrl(url)
  if (!resolved) return ''
  try {
    const parsed = new URL(resolved, window.location.origin)
    if (parsed.pathname.startsWith('/public/')) return parsed.pathname
  } catch {
    return resolved
  }
  return resolved
}

export async function listUploads(): Promise<LibraryItem[]> {
  const rows = await runStore<StoredUpload[]>('readonly', (store) => store.getAll())
  return rows
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((row) => ({
      id: row.id,
      name: row.name,
      url: URL.createObjectURL(row.blob),
      source: 'upload' as const,
      createdAt: row.createdAt,
    }))
}

export async function addUploads(files: File[]) {
  const created: LibraryItem[] = []
  for (const file of files) {
    if (!file.type.startsWith('image/')) continue
    const row: StoredUpload = {
      id: `upload-${crypto.randomUUID()}`,
      name: file.name,
      type: file.type || 'image/jpeg',
      blob: file,
      createdAt: new Date().toISOString(),
    }
    await runStore('readwrite', (store) => store.put(row))
    created.push({
      id: row.id,
      name: row.name,
      url: URL.createObjectURL(file),
      source: 'upload',
      createdAt: row.createdAt,
    })
  }
  if (created.length > 0) notifyMediaChange()
  return created
}

export async function removeUpload(id: string) {
  await runStore('readwrite', (store) => store.delete(id))
  notifyMediaChange()
}

async function readUpload(id: string) {
  return runStore<StoredUpload | undefined>('readonly', (store) => store.get(id))
}

export async function fileFromLibraryItem(item: LibraryItem) {
  if (item.source === 'upload') {
    const stored = await readUpload(item.id)
    if (!stored) throw new Error('Media file is no longer available')
    return new File([stored.blob], stored.name, { type: stored.type || stored.blob.type || 'image/jpeg' })
  }

  const response = await fetch(proxiedMediaUrl(item.url) || item.url)
  if (!response.ok) throw new Error('Could not read that media file')
  const blob = await response.blob()
  const extension = blob.type.split('/')[1] || 'jpg'
  const name = item.name.includes('.') ? item.name : `${item.name}.${extension}`
  return new File([blob], name, { type: blob.type || 'image/jpeg' })
}
