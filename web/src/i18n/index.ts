import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import en from './en'
import ja from './ja'

export const LANGS = ['en', 'ja'] as const
export type Lang = (typeof LANGS)[number]

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { en: { translation: en }, ja: { translation: ja } },
    fallbackLng: 'en',
    supportedLngs: LANGS,
    nonExplicitSupportedLngs: true,
    interpolation: { escapeValue: false },
    returnObjects: true,
    detection: {
      order: ['querystring', 'localStorage', 'navigator'],
      lookupQuerystring: 'lang',
      lookupLocalStorage: 'fumi.lang',
      caches: ['localStorage'],
    },
  })

function syncDocument(lng: string) {
  const lang: Lang = lng.startsWith('ja') ? 'ja' : 'en'
  document.documentElement.lang = lang
  document.title = i18n.t('meta.title')
  document.querySelector('meta[name="description"]')?.setAttribute('content', i18n.t('meta.description'))
}
i18n.on('languageChanged', syncDocument)
syncDocument(i18n.resolvedLanguage ?? 'en')

export function currentLang(): Lang {
  return (i18n.resolvedLanguage ?? 'en').startsWith('ja') ? 'ja' : 'en'
}

export default i18n
