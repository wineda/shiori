import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useReducedMotion } from '../common/useReducedMotion'
import { FoldedLetter } from './FoldedLetter'
import { LetterBody } from './LetterBody'

type Phase = 'sealed' | 'untying' | 'unfolding' | 'open'

interface Props {
  to: string
  when: string
  fromLabel: string
  body: string
  openLabel: string
  hint: string
  alreadyOpen?: boolean
  onOpen?: () => void
  children?: ReactNode
}

const UNTIE_MS = 720
const UNFOLD_MS = 620

/**
 * The signature moment: the cord comes away, the paper opens, the words arrive.
 * Any tap during the animation skips straight to the letter.
 */
export function LetterOpening({ to, when, fromLabel, body, openLabel, hint, alreadyOpen, onOpen, children }: Props) {
  const reduced = useReducedMotion()
  const [phase, setPhase] = useState<Phase>(alreadyOpen ? 'open' : 'sealed')
  const paperRef = useRef<HTMLDivElement>(null)
  const [revealed, setRevealed] = useState(!alreadyOpen)

  useEffect(() => {
    if (phase === 'untying') {
      const id = setTimeout(() => setPhase('unfolding'), UNTIE_MS)
      return () => clearTimeout(id)
    }
    if (phase === 'unfolding') {
      const id = setTimeout(() => setPhase('open'), UNFOLD_MS)
      return () => clearTimeout(id)
    }
    if (phase === 'open' && !alreadyOpen) paperRef.current?.focus({ preventScroll: true })
  }, [phase, alreadyOpen])

  const start = () => {
    onOpen?.()
    setRevealed(!reduced)
    setPhase(reduced ? 'open' : 'untying')
  }

  if (phase === 'sealed' || phase === 'untying') {
    return (
      <div className="letter-stage" data-phase={phase}>
        <button
          type="button"
          className="letter-stage__sealed"
          onClick={phase === 'sealed' ? start : () => setPhase('open')}
          aria-label={openLabel}
        >
          <FoldedLetter to={to} when={when} state={phase === 'untying' ? 'untying' : 'tied'} />
        </button>
        <p className="letter-stage__hint" aria-hidden={phase !== 'sealed'}>
          {hint}
        </p>
      </div>
    )
  }

  return (
    <div className="letter-stage" data-phase={phase} onClick={phase === 'unfolding' ? () => setPhase('open') : undefined}>
      <div
        ref={paperRef}
        tabIndex={-1}
        className={`letter-paper${phase === 'unfolding' ? ' letter-paper--unfolding' : ''}`}
        aria-live="polite"
      >
        <p className="letter-paper__from">{fromLabel}</p>
        <LetterBody text={body} reveal={revealed} />
        {children}
      </div>
    </div>
  )
}
