import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { setFormatLocale } from '../lib/format'
import { dictionaries, languages, type Language, type MessageKey } from './messages'

const STORAGE_KEY = 'rf_lang'

type Vars = Record<string, string | number>

type LanguageContextValue = {
  lang: Language
  dir: 'ltr' | 'rtl'
  setLang: (lang: Language) => void
  t: (key: MessageKey, vars?: Vars) => string
}

const LanguageContext = createContext<LanguageContextValue | null>(null)

function isLanguage(value: string | null): value is Language {
  return languages.includes(value as Language)
}

export function readStoredLanguage(): Language {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (isLanguage(stored)) return stored
  const browser = navigator.language.toLowerCase()
  if (browser.startsWith('ar')) return 'ar'
  if (browser.startsWith('ur')) return 'ur'
  return 'en'
}

function interpolate(template: string, vars?: Vars) {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''))
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => readStoredLanguage())
  const dir = lang === 'en' ? 'ltr' : 'rtl'

  setFormatLocale(lang)

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = dir
    localStorage.setItem(STORAGE_KEY, lang)
    setFormatLocale(lang)
  }, [lang, dir])

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      dir,
      setLang: (next) => {
        setFormatLocale(next)
        setLangState(next)
      },
      t: (key, vars) => interpolate(dictionaries[lang][key] ?? dictionaries.en[key], vars),
    }),
    [lang, dir],
  )

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useI18n() {
  const context = useContext(LanguageContext)
  if (!context) throw new Error('useI18n must be used within LanguageProvider')
  return context
}

export function statusLabel(t: LanguageContextValue['t'], status?: string) {
  if (!status) return ''
  const key = `status${status
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')}` as MessageKey
  if (key in dictionaries.en) return t(key)
  return status.replaceAll('_', ' ')
}

export function roleLabelKey(role?: string): MessageKey {
  if (role === 'admin') return 'roleAdmin'
  if (role === 'manager') return 'roleManager'
  if (role === 'waiter') return 'roleWaiter'
  if (role === 'cashier') return 'roleCashier'
  if (role === 'deliveryboy') return 'roleDeliveryboy'
  return 'roleStaff'
}

export function roleCopyKey(role?: string): MessageKey {
  if (role === 'waiter') return 'roleWaiterCopy'
  if (role === 'cashier') return 'roleCashierCopy'
  if (role === 'deliveryboy') return 'roleDeliveryboyCopy'
  if (role === 'manager') return 'roleManagerCopy'
  return 'roleAdminCopy'
}

export function orderTypeLabel(t: LanguageContextValue['t'], type?: string) {
  if (type === 'delivery') return t('delivery')
  if (type === 'takeaway') return t('takeaway')
  if (type === 'dine-in') return t('dineIn')
  return type || ''
}
