import { useTranslation } from 'react-i18next'

/** Logo: the mizuhiki knot in shiori-beni, with the wordmark *Your*Fumi. */
export function Logo({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation()
  return (
    <span className={`logo${compact ? ' logo--compact' : ''}`} aria-label={t('common.brand')}>
      <span className="logo__mark" aria-hidden="true" />
      <span className="logo__name" aria-hidden="true">
        <i>Your</i>Fumi
      </span>
    </span>
  )
}
