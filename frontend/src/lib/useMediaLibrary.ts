import { useEffect, useMemo, useState } from 'react'
import { fetchDesigns } from '../api/restaurant'
import {
  addUploads,
  listUploads,
  onMediaChange,
  type LibraryItem,
} from './mediaLibrary'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { loadCatalog } from '../store/slices/catalogSlice'

function houseItems(
  menus: { _id: string; name: string; images?: string[] }[],
  categories: { _id: string; name: string; image?: { name?: string; url?: string } }[],
  designs: { _id: string; name: string; preview?: string }[],
): LibraryItem[] {
  const items: LibraryItem[] = []
  for (const menu of menus) {
    menu.images?.forEach((url, index) => {
      if (!url) return
      items.push({
        id: `menu-${menu._id}-${index}`,
        name: menu.name,
        url,
        source: 'menu',
      })
    })
  }
  for (const category of categories) {
    if (!category.image?.url) continue
    items.push({
      id: `category-${category._id}`,
      name: category.image.name || category.name,
      url: category.image.url,
      source: 'category',
    })
  }
  for (const design of designs) {
    if (!design.preview) continue
    items.push({
      id: `design-${design._id}`,
      name: design.name,
      url: design.preview,
      source: 'design',
    })
  }
  return items
}

export function useMediaLibrary() {
  const dispatch = useAppDispatch()
  const menus = useAppSelector((state) => state.catalog.menus)
  const categories = useAppSelector((state) => state.catalog.categories)
  const [uploads, setUploads] = useState<LibraryItem[]>([])
  const [designs, setDesigns] = useState<{ _id: string; name: string; preview?: string }[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    void dispatch(loadCatalog())
  }, [dispatch])

  useEffect(() => {
    let cancelled = false
    async function refresh() {
      setLoading(true)
      try {
        const [nextUploads, nextDesigns] = await Promise.all([
          listUploads(),
          fetchDesigns().catch(() => []),
        ])
        if (cancelled) {
          nextUploads.forEach((item) => URL.revokeObjectURL(item.url))
          return
        }
        setUploads((current) => {
          current.forEach((item) => URL.revokeObjectURL(item.url))
          return nextUploads
        })
        setDesigns(nextDesigns)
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

  const items = useMemo(
    () => [...uploads, ...houseItems(menus, categories, designs)],
    [uploads, menus, categories, designs],
  )

  return { items, uploads, loading }
}

export async function uploadToLibrary(files: File[]) {
  return addUploads(files)
}
