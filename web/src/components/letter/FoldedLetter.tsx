import { MizuhikiCords } from './Mizuhiki'

interface Props {
  to: string
  when: string
  /** 'tied' (static), 'tying' (cords draw in), 'untying' (cords come away) */
  state?: 'tied' | 'tying' | 'untying'
  className?: string
}

/** A folded sheet of paper tied with mizuhiki — the sealed letter. */
export function FoldedLetter({ to, when, state = 'tied', className = '' }: Props) {
  return (
    <svg
      className={`folded-letter folded-letter--${state} ${className}`}
      viewBox="0 0 320 200"
      role="img"
      aria-label={`${to} ${when}`}
    >
      <rect className="fl-paper" x="0.5" y="0.5" width="319" height="199" />
      <line className="fl-fold" x1="0" y1="66" x2="320" y2="66" />
      <text className="fl-to" x="24" y="40">
        {to}
      </text>
      <text className="fl-when" x="24" y="60">
        {when}
      </text>
      <MizuhikiCords />
    </svg>
  )
}
