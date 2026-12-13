/** Splits a letter into lines that appear one after another when revealed. */
export function LetterBody({ text, reveal = false }: { text: string; reveal?: boolean }) {
  const paras = text.split('\n').filter((p) => p.trim() !== '')
  return (
    <div className={`letter-body${reveal ? ' letter-body--reveal' : ''}`}>
      {paras.map((p, i) => (
        <p key={i} style={{ ['--i' as string]: i }}>
          {p}
        </p>
      ))}
    </div>
  )
}
