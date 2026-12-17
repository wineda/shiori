import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LetterOpening } from '../../components/letter/LetterOpening'
import { SealingLetter } from '../../components/letter/SealingLetter'
import { WhisperComposer } from '../../components/whisper/WhisperComposer'
import { WhisperList, type WhisperItem } from '../../components/whisper/WhisperList'

type Step = 0 | 1 | 2

/** A self-contained taste of the ritual. Nothing here is stored or sent. */
export function InteractivePreview() {
  const { t } = useTranslation()
  const [step, setStep] = useState<Step>(0)
  const [whispers, setWhispers] = useState<WhisperItem[]>(() => [
    { id: 'p0', at: new Date(new Date().setHours(8, 15, 0, 0)).toISOString(), text: t('samples.w1') },
  ])
  const [letter, setLetter] = useState('')
  const [sealed, setSealed] = useState(false)
  const [opened, setOpened] = useState(false)
  const [tied, setTied] = useState(false)
  const [round, setRound] = useState(0)

  const steps = [t('preview.stepWhisper'), t('preview.stepSeal'), t('preview.stepOpen')]
  const letterText = letter.trim() || t('samples.l1')

  const markTied = useCallback(() => setTied(true), [])

  const reset = () => {
    setStep(0)
    setLetter('')
    setSealed(false)
    setTied(false)
    setOpened(false)
    setRound((r) => r + 1)
  }

  return (
    <div className="try">
      <ol className="try__steps" aria-label={t('preview.label')}>
        {steps.map((s, i) => (
          <li key={s} aria-current={step === i ? 'step' : undefined} className={i < step ? 'is-done' : ''}>
            <span className="try__num">{i + 1}</span> {s}
          </li>
        ))}
      </ol>

      <div className="try__desk" key={`${round}-${step}`}>
        {step === 0 && (
          <div className="try__panel">
            <WhisperList items={whispers} />
            <WhisperComposer
              onSubmit={(text) =>
                setWhispers((w) => [...w, { id: `p${w.length}`, at: new Date().toISOString(), text }])
              }
            />
            <div className="try__actions">
              <button type="button" className="btn" onClick={() => setStep(1)}>
                {t('preview.next')}
              </button>
            </div>
          </div>
        )}

        {step === 1 && !sealed && (
          <div className="try__panel">
            <ul className="try__recap">
              {whispers.map((w) => (
                <li key={w.id}>{w.text}</li>
              ))}
            </ul>
            <label className="try__label" htmlFor="try-letter">
              {t('app.seal.to')}
            </label>
            <textarea
              id="try-letter"
              className="letter-input"
              rows={4}
              value={letter}
              placeholder={t('app.seal.prompt')}
              onChange={(e) => setLetter(e.target.value)}
            />
            <div className="try__actions">
              <button type="button" className="btn btn--primary" onClick={() => setSealed(true)}>
                {t('app.seal.tie')}
              </button>
            </div>
          </div>
        )}

        {step === 1 && sealed && (
          <div className="try__panel try__panel--center">
            <SealingLetter
              to={t('hero.envelopeTo')}
              when={t('hero.envelopeWhen')}
              body={letterText}
              caption={t('app.seal.sealed')}
              captionBody={t('app.seal.sealedBody')}
              onDone={markTied}
            />
            <div className={`try__actions try__actions--center try__reveal${tied ? ' is-visible' : ''}`}>
              <button type="button" className="btn" onClick={() => setStep(2)}>
                {t('preview.morningComes')}
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="try__panel try__panel--center">
            <LetterOpening
              to={t('hero.envelopeTo')}
              when={t('hero.envelopeWhen')}
              fromLabel={t('preview.fromLastNight')}
              body={letterText}
              openLabel={t('app.letter.openLabel')}
              hint={t('app.letter.tapToOpen')}
              onOpen={() => setTimeout(() => setOpened(true), 1400)}
            />
            <p className={`try__finale${opened ? ' is-visible' : ''}`} aria-hidden={!opened}>
              {t('preview.finale')}
            </p>
            <div className="try__actions try__actions--center">
              <button type="button" className="link-btn" onClick={reset}>
                {t('preview.tryAgain')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
