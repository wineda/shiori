import { useTranslation } from 'react-i18next'
import { Logo } from '../../components/brand/Logo'
import { LanguageSwitch } from '../../components/common/LanguageSwitch'
import { FoldedLetter } from '../../components/letter/FoldedLetter'
import { InteractivePreview } from './InteractivePreview'
import './landing.css'

interface Step {
  time: string
  name: string
  kanji: string
  title: string
  body: string
}
interface Plan {
  name: string
  price: string
  per: string
  alt?: string
  items: string[]
}

export function LandingPage() {
  const { t } = useTranslation()
  const steps = t('ritual.steps', { returnObjects: true }) as Step[]
  const no = t('philosophy.no', { returnObjects: true }) as string[]
  const today = t('privacy.today', { returnObjects: true }) as string[]
  const planned = t('privacy.planned', { returnObjects: true }) as string[]
  const free = t('pricing.free', { returnObjects: true }) as Plan
  const plus = t('pricing.plus', { returnObjects: true }) as Plan

  return (
    <div className="lp">
      <a className="skip-link" href="#main">
        {t('common.skip')}
      </a>
      <header className="lp-header">
        <a href={import.meta.env.BASE_URL} className="lp-header__logo" aria-label="YourFumi">
          <Logo />
        </a>
        <nav className="lp-header__nav" aria-label="Primary">
          <a href="#philosophy">{t('nav.philosophy')}</a>
          <a href="#ritual">{t('nav.ritual')}</a>
          <a href="#privacy">{t('nav.privacy')}</a>
          <a href="#pricing">{t('nav.pricing')}</a>
        </nav>
        <div className="lp-header__end">
          <LanguageSwitch />
          <a href="#try" className="lp-header__open">
            {t('nav.open')}
          </a>
        </div>
      </header>

      <main id="main">
        {/* Hero */}
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero__text">
            <p className="eyebrow">{t('hero.eyebrow')}</p>
            <h1 id="hero-title" className="hero__title pre-line">
              {t('hero.title')}
            </h1>
            <p className="hero__lead">{t('hero.lead')}</p>
            <div className="hero__cta">
              <a href="#try" className="btn btn--primary">
                {t('common.cta')}
              </a>
              <p className="hero__note">{t('common.ctaNote')}</p>
            </div>
          </div>
          <div className="hero__visual">
            <div className="hero__sheet" aria-hidden="true" />
            <FoldedLetter to={t('hero.envelopeTo')} when={t('hero.envelopeWhen')} />
          </div>
        </section>

        {/* Philosophy */}
        <section id="philosophy" className="lp-section philosophy" aria-labelledby="ph-title">
          <p className="lp-section__label">{t('philosophy.label')}</p>
          <div className="lp-section__body">
            <h2 id="ph-title" className="lp-h2 pre-line">
              {t('philosophy.title')}
            </h2>
            <div className="philosophy__text">
              <p>{t('philosophy.body1')}</p>
              <p>{t('philosophy.body2')}</p>
            </div>
            <p className="philosophy__no">
              {no.map((n) => (
                <span key={n}>{n}</span>
              ))}
            </p>
          </div>
        </section>

        {/* Ritual */}
        <section id="ritual" className="lp-section ritual" aria-labelledby="ri-title">
          <p className="lp-section__label">{t('ritual.label')}</p>
          <div className="lp-section__body">
            <h2 id="ri-title" className="lp-h2">
              {t('ritual.title')}
            </h2>
            <ol className="ritual__day">
              {steps.map((s) => (
                <li key={s.name} className="ritual__step">
                  <p className="ritual__time">{s.time}</p>
                  <span className="ritual__kanji" aria-hidden="true">
                    {s.kanji}
                  </span>
                  <div className="ritual__words">
                    <h3 className="ritual__name">{s.name}</h3>
                    <p className="ritual__title">{s.title}</p>
                    <p className="ritual__body">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Interactive preview */}
        <section id="try" className="lp-section lp-section--paper try-section" aria-labelledby="try-title">
          <p className="lp-section__label">{t('preview.label')}</p>
          <div className="lp-section__body">
            <h2 id="try-title" className="lp-h2">
              {t('preview.title')}
            </h2>
            <p className="lp-lead">{t('preview.lead')}</p>
            <InteractivePreview />
          </div>
        </section>

        {/* Privacy */}
        <section id="privacy" className="lp-section privacy" aria-labelledby="pr-title">
          <p className="lp-section__label">{t('privacy.label')}</p>
          <div className="lp-section__body">
            <h2 id="pr-title" className="lp-h2 pre-line">
              {t('privacy.title')}
            </h2>
            <p className="lp-lead">{t('privacy.lead')}</p>
            <div className="privacy__cols">
              <div>
                <h3 className="lp-h3">{t('privacy.todayTitle')}</h3>
                <ul className="ruled-list">
                  {today.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="lp-h3">{t('privacy.plannedTitle')}</h3>
                <ul className="ruled-list">
                  {planned.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
                <p className="fine">{t('privacy.plannedNote')}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Reflection */}
        <section className="lp-section reflection" aria-labelledby="re-title">
          <p className="lp-section__label">{t('reflection.label')}</p>
          <div className="lp-section__body reflection__grid">
            <div>
              <h2 id="re-title" className="lp-h2 pre-line">
                {t('reflection.title')}
              </h2>
              <div className="reflection__text">
                <p>{t('reflection.body1')}</p>
                <p>{t('reflection.body2')}</p>
              </div>
            </div>
            <figure className="reflection__quote">
              <figcaption className="eyebrow">{t('reflection.quoteLabel')}</figcaption>
              <blockquote>{t('reflection.quote')}</blockquote>
              <p className="fine">{t('reflection.note')}</p>
            </figure>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="lp-section pricing" aria-labelledby="pc-title">
          <p className="lp-section__label">{t('pricing.label')}</p>
          <div className="lp-section__body">
            <h2 id="pc-title" className="lp-h2">
              {t('pricing.title')}
            </h2>
            <p className="lp-lead">{t('pricing.lead')}</p>
            <div className="pricing__table">
              {[free, plus].map((p, i) => (
                <div key={p.name} className={`plan${i === 1 ? ' plan--plus' : ''}`}>
                  <h3 className="plan__name">{p.name}</h3>
                  <p className="plan__price">
                    <span className="plan__amount">{p.price}</span> <span className="plan__per">{p.per}</span>
                  </p>
                  <p className="plan__alt">{p.alt ?? ' '}</p>
                  <ul className="ruled-list">
                    {p.items.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <p className="fine">{t('pricing.note')}</p>
          </div>
        </section>

        {/* Closing */}
        <section className="closing" aria-labelledby="cl-title">
          <h2 id="cl-title" className="closing__title">
            {t('closing.title')}
          </h2>
          <p className="closing__body">{t('closing.body')}</p>
          <a href="#try" className="btn btn--primary">
            {t('common.cta')}
          </a>
          <p className="hero__note">{t('common.ctaNote')}</p>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-footer__brand">
          <Logo compact />
          <p>{t('footer.tagline')}</p>
        </div>
        <p className="fine lp-footer__proto">{t('footer.prototype')}</p>
        <div className="lp-footer__end">
          <LanguageSwitch />
          <p className="fine">{t('footer.rights')}</p>
        </div>
      </footer>
    </div>
  )
}
