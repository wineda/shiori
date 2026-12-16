import { useEffect, useState } from 'react'
import { useReducedMotion } from '../common/useReducedMotion'
import { FoldedLetter } from './FoldedLetter'

type Phase = 'folding' | 'tying' | 'sealed'

interface Props {
  to: string
  when: string
  body: string
  caption: string
  captionBody: string
  onDone?: () => void
}

const FOLD_MS = 520
const TIE_MS = 900

/** Folding the paper and tying the cord: sending today to tomorrow. */
export function SealingLetter({ to, when, body, caption, captionBody, onDone }: Props) {
  const reduced = useReducedMotion()
  const [phase, setPhase] = useState<Phase>(reduced ? 'sealed' : 'folding')

  useEffect(() => {
    if (phase === 'folding') {
      const id = setTimeout(() => setPhase('tying'), FOLD_MS)
      return () => clearTimeout(id)
    }
    if (phase === 'tying') {
      const id = setTimeout(() => setPhase('sealed'), TIE_MS)
      return () => clearTimeout(id)
    }
    onDone?.()
  }, [phase, onDone])

  return (
    <div className="sealing" data-phase={phase} onClick={() => setPhase('sealed')}>
      {phase === 'folding' ? (
        <div className="sealing__paper" aria-hidden="true">
          <p>{body}</p>
        </div>
      ) : (
        <FoldedLetter to={to} when={when} state={phase === 'tying' ? 'tying' : 'tied'} />
      )}
      <div className="sealing__caption" role="status">
        {phase === 'sealed' && (
          <>
            <p className="sealing__title">{caption}</p>
            <p className="sealing__body">{captionBody}</p>
          </>
        )}
      </div>
    </div>
  )
}
