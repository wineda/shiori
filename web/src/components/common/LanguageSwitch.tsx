import { useTranslation } from 'react-i18next'
import { LANGS } from '../../i18n'

export function LanguageSwitch() {
  const { t, i18n } = useTranslation()
  const current = i18n.resolvedLanguage?.startsWith('ja') ? 'ja' : 'en'
  return (
    <div className="lang-switch" role="group" aria-label={t('common.language')}>
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={current === l}
          onClick={() => void i18n.changeLanguage(l)}
        >
          {l === 'en' ? 'EN' : '日本語'}
        </button>
      ))}
    </div>
  )
}
