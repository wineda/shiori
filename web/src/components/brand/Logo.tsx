import { useTranslation } from 'react-i18next'

/** Wordmark: 文 set in Mincho over a short shiori-beni rule, with the Latin name. */
export function Logo({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation()
  return (
    <span className={`logo${compact ? ' logo--compact' : ''}`}>
      <span className="logo__mark" aria-hidden="true">
        文
      </span>
      <span className="logo__name">{t('common.brand')}</span>
    </span>
  )
}
