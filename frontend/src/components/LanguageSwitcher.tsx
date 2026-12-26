import { languageNames, languages } from '../i18n/messages'
import { useI18n } from '../i18n/LanguageContext'

export function LanguageSwitcher({ light = false }: { light?: boolean }) {
  const { lang, setLang, t } = useI18n()

  return (
    <label className={`inline-flex items-center gap-2 text-sm ${light ? 'text-[#f6efe4]' : 'text-ink'}`}>
      <span className="sr-only">{t('language')}</span>
      <select
        className={`rounded-full border px-2.5 py-1.5 text-sm outline-none ${
          light
            ? 'border-[#f6efe4]/40 bg-transparent text-[#f6efe4]'
            : 'border-line bg-paper text-ink'
        }`}
        value={lang}
        aria-label={t('language')}
        onChange={(event) => setLang(event.target.value as typeof lang)}
      >
        {languages.map((item) => (
          <option key={item} value={item} className="text-ink">
            {languageNames[item]}
          </option>
        ))}
      </select>
    </label>
  )
}
