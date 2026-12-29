import { mediaUrl } from './format'

const CHANGE_EVENT = 'rf-media'

export type MediaSource = 'upload' | 'menu' | 'category' | 'design'

export type LibraryItem = {
  id: string
  name: string
  url: string
  source: MediaSource
  createdAt?: string
}

export type PickedImage = {
  key: string
  name: string
  preview: string
  file?: File
  url?: string
}

export function onMediaChange(listener: () => void) {
  window.addEventListener(CHANGE_EVENT, listener)
  return () => window.removeEventListener(CHANGE_EVENT, listener)
}

export function notifyMediaChange() {
  window.dispatchEvent(new Event(CHANGE_EVENT))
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

export function pickedFromFiles(files: File[]): PickedImage[] {
  return files
    .filter((file) => file.type.startsWith('image/'))
    .map((file) => ({
      key: `file-${file.name}-${file.size}-${file.lastModified}`,
      name: file.name,
      preview: URL.createObjectURL(file),
      file,
    }))
}

export function pickedFromLibrary(items: LibraryItem[]): PickedImage[] {
  return items.map((item) => ({
    key: `media-${item.id}`,
    name: item.name,
    preview: proxiedMediaUrl(item.url) || item.url,
    url: item.url,
  }))
}

export function splitPicked(images: PickedImage[]) {
  return {
    files: images.flatMap((image) => (image.file ? [image.file] : [])),
    mediaUrls: images.flatMap((image) => (image.url ? [image.url] : [])),
    mediaName: images.find((image) => image.url)?.name,
  }
}
