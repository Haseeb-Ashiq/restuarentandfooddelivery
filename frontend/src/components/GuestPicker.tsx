import { useEffect, useMemo, useRef, useState } from 'react'
import { useI18n } from '../i18n/LanguageContext'
import type { Customer } from '../types'
import { control, muted } from '../ui'

export function GuestPicker({
  customers,
  value,
  required,
  emptyLabel,
  onChange,
}: {
  customers: Customer[]
  value: string
  required?: boolean
  emptyLabel: string
  onChange: (id: string) => void
}) {
  const { t } = useI18n()
  const rootRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const selected = customers.find((item) => item._id === value)
  const needle = query.trim().toLowerCase()

  const visible = useMemo(() => {
    if (!needle) return customers
    return customers.filter((item) =>
      `${item.name} ${item.email ?? ''} ${item.phone ?? ''}`.toLowerCase().includes(needle),
    )
  }, [customers, needle])

  useEffect(() => {
    if (!open) {
      setQuery('')
      return
    }
    searchRef.current?.focus()
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function choose(id: string) {
    onChange(id)
    setQuery('')
    setOpen(false)
  }

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        className={`${control} flex items-center justify-between gap-2 text-start`}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-required={required}
        onClick={() => setOpen((current) => !current)}
      >
        <span className={selected ? 'truncate' : `${muted} truncate`}>{selected?.name ?? emptyLabel}</span>
        <span aria-hidden="true" className="text-bark">▾</span>
      </button>
      {open && (
        <div className="absolute inset-x-0 bottom-[calc(100%+0.25rem)] z-30 overflow-hidden rounded-xl border border-line bg-paper shadow-[0_18px_40px_rgba(28,20,16,0.12)]">
          <div className="border-b border-line p-2">
            <input
              ref={searchRef}
              className={control}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('searchGuests')}
              aria-label={t('searchGuests')}
            />
          </div>
          <ul className="max-h-52 overflow-y-auto py-1" role="listbox">
            {!required && (!needle || emptyLabel.toLowerCase().includes(needle)) && (
              <li>
                <button
                  type="button"
                  role="option"
                  aria-selected={!value}
                  className={`flex w-full px-3 py-2 text-start text-sm ${!value ? 'bg-cream font-medium' : 'hover:bg-cream'}`}
                  onClick={() => choose('')}
                >
                  {emptyLabel}
                </button>
              </li>
            )}
            {visible.map((item) => (
              <li key={item._id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={item._id === value}
                  className={`grid w-full px-3 py-2 text-start ${item._id === value ? 'bg-cream' : 'hover:bg-cream'}`}
                  onClick={() => choose(item._id)}
                >
                  <span className="truncate text-sm font-medium">{item.name}</span>
                  {(item.phone || item.email) && (
                    <span className={`${muted} truncate text-xs`}>{item.phone || item.email}</span>
                  )}
                </button>
              </li>
            ))}
            {visible.length === 0 && (required || (needle && !emptyLabel.toLowerCase().includes(needle))) && (
              <li className={`${muted} px-3 py-3 text-sm`}>{t('noGuestsMatch')}</li>
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
