import { useEffect, useState } from 'react'
import { deleteMedia, fetchMedia, uploadMedia } from '../api/restaurant'
import { notifyMediaChange, onMediaChange, type LibraryItem } from './mediaLibrary'

export function useMediaLibrary() {
  const [items, setItems] = useState<LibraryItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    async function refresh() {
      setLoading(true)
      try {
        const next = await fetchMedia()
        if (!cancelled) setItems(next)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void refresh()
    const stop = onMediaChange(() => {
      void refresh()
    })
    return () => {
      cancelled = true
      stop()
    }
  }, [])

  return { items, loading }
}

export async function uploadToLibrary(files: File[]) {
  const created = await uploadMedia(files)
  notifyMediaChange()
  return created
}

export async function removeFromLibrary(id: string) {
  await deleteMedia(id)
  notifyMediaChange()
}
