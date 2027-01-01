import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { fetchSettings } from '../api/restaurant'
import { isHouseCurrency, setFormatCurrency } from '../lib/format'
import { socket } from '../lib/socket'
import { applyThemeColor } from '../lib/theme'
import { normalizeHours } from '../lib/hours'
import type { HouseSettings } from '../types'

const DEFAULT_SETTINGS: HouseSettings = {
  name: 'Rue & Ember',
  logoUrl: '',
  gst: 0,
  address: '12 Lantern Street',
  themeColor: '#c4512c',
  currency: 'USD',
  hours: normalizeHours(),
}

function normalizeSettings(next?: Partial<HouseSettings> | null): HouseSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...next,
    currency: isHouseCurrency(next?.currency) ? next.currency : DEFAULT_SETTINGS.currency,
    hours: normalizeHours(next?.hours),
  }
}

type SettingsContextValue = {
  settings: HouseSettings
  ready: boolean
  setSettings: (next: HouseSettings) => void
}

const SettingsContext = createContext<SettingsContextValue | null>(null)

function SettingsTree({ children }: { children: ReactNode }) {
  useSettings()
  return children
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettingsState] = useState<HouseSettings>(DEFAULT_SETTINGS)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false

    const load = () => {
      void fetchSettings()
        .then((next) => {
          if (!cancelled) setSettingsState(normalizeSettings(next))
        })
        .catch(() => {
          if (!cancelled) setSettingsState((current) => current)
        })
        .finally(() => {
          if (!cancelled) setReady(true)
        })
    }

    const onSettings = (next: Partial<HouseSettings>) => {
      if (!cancelled) setSettingsState(normalizeSettings(next))
    }

    const onVisible = () => {
      if (document.visibilityState === 'visible') load()
    }

    load()
    socket.on('settings:updated', onSettings)
    window.addEventListener('focus', load)
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      cancelled = true
      socket.off('settings:updated', onSettings)
      window.removeEventListener('focus', load)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  setFormatCurrency(settings.currency)
  applyThemeColor(settings.themeColor)

  useEffect(() => {
    applyThemeColor(settings.themeColor)
    setFormatCurrency(settings.currency)
    document.title = settings.name || DEFAULT_SETTINGS.name
  }, [settings.name, settings.themeColor, settings.currency])

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings,
      ready,
      setSettings: (next) => setSettingsState(normalizeSettings(next)),
    }),
    [settings, ready],
  )

  return (
    <SettingsContext.Provider value={value}>
      <SettingsTree>{children}</SettingsTree>
    </SettingsContext.Provider>
  )
}

export function useSettings() {
  const context = useContext(SettingsContext)
  if (!context) throw new Error('useSettings must be used within SettingsProvider')
  return context
}

export { DEFAULT_SETTINGS }
