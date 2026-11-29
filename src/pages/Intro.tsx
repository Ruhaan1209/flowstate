import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { Stage } from '../components/Stage'
import { Wordmark } from '../components/Logo'
import { introSections, photoSrc, photoSrcSet } from '../content/introSections'
import { markIntroSeen } from '../lib/introState'
import './Intro.css'

const PANEL_COUNT = introSections.length + 2 // opening + sections + enter
const LABELS = ['Start', ...introSections.map((s) => s.lines.join(' ')), 'Enter Flowstate']

export default function Intro() {
  const navigate = useNavigate()
  const scrollerRef = useRef<HTMLElement>(null)
  const panelRefs = useRef<(HTMLElement | null)[]>([])
  const [active, setActive] = useState(0)
  const [leaving, setLeaving] = useState(false)

  // Scroll-linked parallax + active panel tracking (one rAF per frame; re-renders only when the index changes)
  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    scroller.focus({ preventScroll: true })

    let frame = 0
    const update = () => {
      frame = 0
      const vh = scroller.clientHeight || 1
      const top = scroller.scrollTop
      // continuous position (0 = opening … 4 = enter) drives the story-style progress bar
      scroller.parentElement?.style.setProperty('--pos', (top / vh).toFixed(4))
      panelRefs.current.forEach((panel, i) => {
        if (!panel) return
        const p = Math.max(-1, Math.min(1, (i * vh - top) / vh))
        panel.style.setProperty('--p', p.toFixed(4))
      })
      setActive(Math.round(top / vh))
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    scroller.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      scroller.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [])

  const goTo = useCallback((index: number) => {
    const scroller = scrollerRef.current
    if (!scroller) return
    scroller.scrollTo({ top: index * scroller.clientHeight, behavior: 'smooth' })
  }, [])

  const enter = () => {
    if (leaving) return
    markIntroSeen()
    setLeaving(true)
    window.setTimeout(() => navigate('/auth'), 520)
  }

  const isLast = active === PANEL_COUNT - 1
  const setRef = (i: number) => (el: HTMLElement | null) => {
    panelRefs.current[i] = el
  }

  return (
    <Stage className={`intro${leaving ? ' is-leaving' : ''}`}>
      <div className={`intro__chrome${active > 0 && !isLast ? ' is-visible' : ''}`}>
        <button className="chrome__brand" onClick={() => goTo(0)} aria-label="Back to start">
          <Wordmark />
        </button>
        <button className="chrome__skip" onClick={() => goTo(PANEL_COUNT - 1)}>
          Skip
        </button>
      </div>

      {/* Story-style progress: one segment per screen after the opening, filling as you scroll */}
      <nav className={`intro__progress${active === 0 ? ' is-hidden' : ''}`} aria-label="Introduction progress">
        {LABELS.slice(1).map((label, i) => (
          <button
            key={label}
            className="progress__seg"
            style={{ '--k': i + 1 } as CSSProperties}
            onClick={() => goTo(i + 1)}
            aria-label={`Go to ${label}`}
            aria-current={active === i + 1 ? 'step' : undefined}
          >
            <span />
          </button>
        ))}
      </nav>

      <main ref={scrollerRef} className="intro__scroller" tabIndex={-1}>
        {/* Opening — the name, alone, with light rising from below */}
        <section ref={setRef(0)} className="panel panel--sky panel--opening" aria-label="Flowstate">
          <Wordmark as="h1" className="opening__wordmark" />
          <button className="opening__cue" onClick={() => goTo(1)} aria-label="Begin">
            <span className="cue__line" aria-hidden="true" />
          </button>
        </section>

        {introSections.map((s, i) => {
          const index = i + 1
          return (
            <section
              key={s.id}
              ref={setRef(index)}
              className={`panel panel--photo panel--${s.placement}${active === index ? ' is-active' : ''}`}
              style={{ '--pos': s.photo.position, '--exposure': s.photo.exposure } as CSSProperties}
              aria-labelledby={`h-${s.id}`}
            >
              <div className="panel__media">
                <div className="panel__frame">
                  <img
                    className="panel__img"
                    src={photoSrc(s.photo)}
                    srcSet={photoSrcSet(s.photo)}
                    sizes="(min-width: 600px) 430px, 100vw"
                    alt={s.photo.alt}
                    loading="eager"
                    decoding="async"
                    onLoad={(e) => e.currentTarget.classList.add('is-loaded')}
                  />
                  {s.placement === 'lamp' && <div className="lamp__cone" aria-hidden="true" />}
                </div>
              </div>
              <div className="panel__tint" aria-hidden="true" />
              <div className="panel__shade" aria-hidden="true" />

              <div className="panel__content">
                <h2 className="panel__heading" id={`h-${s.id}`}>
                  {s.lines.map((line, li) => (
                    <span className="line" key={line} style={{ '--li': li } as CSSProperties}>
                      <span>{line}</span>
                    </span>
                  ))}
                </h2>
              </div>
            </section>
          )
        })}

        {/* Enter — the founder's own sunset */}
        <section
          ref={setRef(PANEL_COUNT - 1)}
          className={`panel panel--enter${isLast ? ' is-active' : ''}`}
          aria-label="Enter Flowstate"
        >
          <div className="panel__media">
            <div className="panel__frame">
              <img
                className="panel__img"
                src="/images/enter-sunset.jpg"
                alt="A lakeside promenade at dusk, the last orange light of the sunset on the horizon beneath a deep blue sky."
                loading="eager"
                decoding="async"
                onLoad={(e) => e.currentTarget.classList.add('is-loaded')}
              />
            </div>
          </div>
          <div className="panel__shade" aria-hidden="true" />
          <div className="enter__content">
            <p className="enter__statement">
              One private place to become who you intend to be.
            </p>
            <button className="enter-btn" onClick={enter}>
              <span className="enter-btn__glow" aria-hidden="true" />
              <span className="enter-btn__label">
                Enter <em>Flowstate</em>
              </span>
              <span className="enter-btn__icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18">
                  <path
                    d="M5 12h13M13 6l6 6-6 6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            </button>
          </div>
        </section>
      </main>
    </Stage>
  )
}
