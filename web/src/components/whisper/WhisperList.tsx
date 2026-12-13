import { useTranslation } from 'react-i18next'
import { formatTime } from '../../lib/date'

export interface WhisperItem {
  id: string
  at: string
  text: string
}

/** Lines in the margin of the day — a time, a line, nothing else. */
export function WhisperList({
  items,
  onRemove,
  emptyText,
}: {
  items: WhisperItem[]
  onRemove?: (id: string) => void
  emptyText?: string
}) {
  const { t, i18n } = useTranslation()
  if (items.length === 0 && emptyText) return <p className="whispers__empty">{emptyText}</p>
  return (
    <ol className="whispers">
      {items.map((w) => (
        <li key={w.id} className="whisper">
          <time className="whisper__time" dateTime={w.at}>
            {formatTime(w.at, i18n.resolvedLanguage ?? 'en')}
          </time>
          <p className="whisper__text">{w.text}</p>
          {onRemove && (
            <button type="button" className="whisper__remove" onClick={() => onRemove(w.id)}>
              {t('app.today.delete')}
            </button>
          )}
        </li>
      ))}
    </ol>
  )
}
