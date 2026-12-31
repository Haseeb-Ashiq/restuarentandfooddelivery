import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { BrowserRouter } from 'react-router-dom'
import App from './App.tsx'
import { store } from './store'
import { LanguageProvider } from './i18n/LanguageContext'
import { SettingsProvider } from './settings/SettingsContext'
import { installDomGuard } from './lib/domGuard'
import { setFormatLocale } from './lib/format'
import { readStoredLanguage } from './i18n/LanguageContext'
import './index.css'

installDomGuard()

setFormatLocale(readStoredLanguage())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <LanguageProvider>
        <SettingsProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </SettingsProvider>
      </LanguageProvider>
    </Provider>
  </StrictMode>,
)
