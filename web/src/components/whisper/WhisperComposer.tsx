import { useId, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'

/** A single line, written as it comes. Enter to leave it; Shift+Enter for a new line. */
export function WhisperComposer({ onSubmit, autoFocus }: { onSubmit: (text: string) => void; autoFocus?: boolean }) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const id = useId()

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    const v = text.trim()
    if (!v) return
    onSubmit(v)
    setText('')
  }
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e)
  }

  return (
    <form className="composer" onSubmit={submit}>
      <label htmlFor={id} className="visually-hidden">
        {t('app.today.label')}
      </label>
      <textarea
        id={id}
        className="composer__input"
        rows={1}
        value={text}
        maxLength={280}
        placeholder={t('app.today.placeholder')}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKey}
        autoFocus={autoFocus}
        enterKeyHint="send"
      />
      <button type="submit" className="composer__send" disabled={!text.trim()}>
        {t('app.today.send')}
      </button>
    </form>
  )
}
