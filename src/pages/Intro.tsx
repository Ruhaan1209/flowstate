import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Stage } from '../components/Stage'
import { Wordmark } from '../components/Logo'
import { Starfield } from '../components/Starfield'
import { introSections, photoSrc, photoSrcSet, type IntroSection } from '../content/introSections'
import { onboardingQuestions, type OnboardingQuestion } from '../content/onboardingQuestions'
import { markIntroSeen } from '../lib/introState'
import { firstName, getAnswers, getName, saveAnswers, saveName, type Answers } from '../lib/profile'
import './Intro.css'

/**
 * Onboarding. The person moves forward only with the Continue buttons (no free scrolling),
 * and each step glides up into view. Steps after the opening each get a segment in the progress bar.
 */
const STEPS = ['opening', 'name', ...onboardingQuestions.map((q) => q.id), 'enter']
const LAST = STEPS.length - 1
const NAME_STEP = 1
const FIRST_QUESTION_STEP = NAME_STEP + 1
const NAME_MAX = 40

const namePhoto = introSections[0].photo

/** Slow in, slow out — the glide between screens */
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

function ArrowIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path
        d="M5 12h13M13 6l6 6-6 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** A step's background photograph, with the shared parallax and grade */
function PanelPhoto({ photo }: { photo: IntroSection['photo'] }) {
  return (
    <>
      <div className="panel__media">
        <div className="panel__frame">
          <img
            className="panel__img"
            src={photoSrc(photo)}
            srcSet={photoSrcSet(photo)}
            sizes="(min-width: 600px) 430px, 100vw"
            alt={photo.alt}
            loading="eager"
            decoding="async"
            onLoad={(e) => e.currentTarget.classList.add('is-loaded')}
          />
        </div>
      </div>
      <div className="panel__tint" aria-hidden="true" />
      <div className="panel__shade" aria-hidden="true" />
    </>
  )
}

/** The heading's lines, each revealed from below in turn */
function Heading({ id, lines, className = '' }: { id: string; lines: string[]; className?: string }) {
  return (
    <h2 className={`panel__heading ask__heading ${className}`} id={id}>
      {lines.map((line, li) => (
        <span className="line" key={line} style={{ '--li': li } as CSSProperties}>
          <span>{line}</span>
        </span>
      ))}
    </h2>
  )
}

/** One onboarding question: a two-column grid when several answers are allowed, a single column when only one is */
function Choices({
  question,
  selected,
  onChange,
}: {
  question: OnboardingQuestion
  selected: string[]
  onChange: (next: string[]) => void
}) {
  const toggle = (id: string) => {
    if (!question.multi) return onChange([id])
    onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id])
  }

  return (
    <div
      className={`choices ${question.multi ? 'choices--grid' : 'choices--list'}`}
      role={question.multi ? 'group' : 'radiogroup'}
      aria-labelledby={`h-${question.id}`}
    >
      {question.options.map((option, oi) => {
        const on = selected.includes(option.id)
        return (
          <button
            key={option.id}
            type="button"
            className={`choice${on ? ' is-selected' : ''}`}
            style={{ '--oi': oi } as CSSProperties}
            {...(question.multi ? { 'aria-pressed': on } : { role: 'radio', 'aria-checked': on })}
            onClick={() => toggle(option.id)}
          >
            <span className="choice__label">{option.label}</span>
            {question.multi ? (
              <span className="choice__check" aria-hidden="true">
                <CheckIcon />
              </span>
            ) : (
              <span className="choice__dot" aria-hidden="true" />
            )}
          </button>
        )
      })}
    </div>
  )
}

export default function Intro() {
  const navigate = useNavigate()
  const scrollerRef = useRef<HTMLElement>(null)
  const panelRefs = useRef<(HTMLElement | null)[]>([])
  const nameRef = useRef<HTMLInputElement>(null)
  const [active, setActive] = useState(0)
  const activeRef = useRef(0)
  activeRef.current = active
  const [leaving, setLeaving] = useState(false)
  const [name, setName] = useState(getName)
  const [answers, setAnswers] = useState<Answers>(getAnswers)

  const glideFrame = useRef(0)
  const gliding = useRef(false)

  /** Glide to a step with a long, eased motion, then run `onArrive`. */
  const goTo = useCallback((index: number, onArrive?: () => void) => {
    const scroller = scrollerRef.current
    if (!scroller || gliding.current) return
    const vh = scroller.clientHeight
    const target = Math.max(0, Math.min(LAST, index)) * vh
    const start = scroller.scrollTop
    const distance = target - start
    if (Math.abs(distance) < 1) return onArrive?.()

    cancelAnimationFrame(glideFrame.current)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      scroller.scrollTop = target
      requestAnimationFrame(() => onArrive?.())
      return
    }

    gliding.current = true
    const pages = Math.abs(distance) / vh
    const duration = Math.min(1450, 880 + (pages - 1) * 200)
    const t0 = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / duration)
      scroller.scrollTop = start + distance * easeInOutCubic(t)
      if (t < 1) {
        glideFrame.current = requestAnimationFrame(step)
      } else {
        gliding.current = false
        // let React mark the new step active (and un-inert it) before anything takes focus
        requestAnimationFrame(() => onArrive?.())
      }
    }
    glideFrame.current = requestAnimationFrame(step)
  }, [])

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return

    // Scroll-linked parallax, crossfades and active-step tracking (one rAF per frame)
    let frame = 0
    const update = () => {
      frame = 0
      const vh = scroller.clientHeight || 1
      const top = scroller.scrollTop
      // continuous position (0 = opening … LAST = enter) drives the story-style progress bar
      scroller.parentElement?.style.setProperty('--pos', (top / vh).toFixed(4))
      panelRefs.current.forEach((panel, i) => {
        if (!panel) return
        const p = Math.max(-1, Math.min(1, (i * vh - top) / vh))
        panel.style.setProperty('--p', p.toFixed(4))
        panel.style.setProperty('--pa', Math.abs(p).toFixed(4))
      })
      setActive(Math.round(top / vh))
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    // Keep the current step in place if the window is resized
    const onResize = () => {
      if (gliding.current) return
      scroller.scrollTop = activeRef.current * scroller.clientHeight
      onScroll()
    }

    update()
    scroller.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    return () => {
      scroller.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      cancelAnimationFrame(frame)
      cancelAnimationFrame(glideFrame.current)
    }
  }, [])

  const trimmedName = name.trim()

  const submitName = (e: FormEvent) => {
    e.preventDefault()
    if (!trimmedName) {
      nameRef.current?.focus()
      return
    }
    saveName(trimmedName)
    nameRef.current?.blur() // close the phone keyboard before gliding on
    goTo(FIRST_QUESTION_STEP)
  }

  const answerQuestion = (id: string, chosen: string[]) => {
    setAnswers((current) => {
      const next = { ...current, [id]: chosen }
      saveAnswers(next)
      return next
    })
  }

  const enter = () => {
    if (leaving) return
    markIntroSeen()
    setLeaving(true)
    window.setTimeout(() => navigate('/auth'), 520)
  }

  const setRef = (i: number) => (el: HTMLElement | null) => {
    panelRefs.current[i] = el
  }
  const isLast = active === LAST
  const first = firstName(trimmedName)

  return (
    <Stage className={`intro${leaving ? ' is-leaving' : ''}`}>
      <div className={`intro__chrome${active > 0 && !isLast ? ' is-visible' : ''}`}>
        <span className="chrome__brand">
          <Wordmark />
        </span>
        <button className="chrome__back" onClick={() => goTo(active - 1)}>
          Back
        </button>
      </div>

      {/* Story-style progress: one segment per step after the opening, filling as each step arrives */}
      <div
        className={`intro__progress${active === 0 ? ' is-hidden' : ''}`}
        style={{ '--steps': LAST } as CSSProperties}
        role="progressbar"
        aria-label="Onboarding progress"
        aria-valuemin={1}
        aria-valuemax={LAST}
        aria-valuenow={Math.max(1, active)}
      >
        {STEPS.slice(1).map((step, i) => (
          <span key={step} className="progress__seg" style={{ '--k': i + 1 } as CSSProperties}>
            <span />
          </span>
        ))}
      </div>

      <main ref={scrollerRef} className="intro__scroller">
        {/* Opening — the name, alone, with light rising from below */}
        <section
          ref={setRef(0)}
          className="panel panel--sky panel--opening"
          aria-label="Flowstate"
          inert={active !== 0}
        >
          <Starfield />
          <Wordmark as="h1" className="opening__wordmark" />
          <button
            className="continue-btn opening__continue"
            onClick={() => goTo(NAME_STEP, () => nameRef.current?.focus({ preventScroll: true }))}
          >
            Continue
            <ArrowIcon />
          </button>
        </section>

        {/* Name — the first question */}
        <section
          ref={setRef(NAME_STEP)}
          className={`panel panel--photo panel--ask panel--name${active === NAME_STEP ? ' is-active' : ''}`}
          style={{ '--pos': namePhoto.position, '--exposure': namePhoto.exposure } as CSSProperties}
          aria-labelledby="h-name"
          inert={active !== NAME_STEP}
        >
          <PanelPhoto photo={namePhoto} />

          <form className="panel__content ask" onSubmit={submitName} noValidate>
            <Heading id="h-name" lines={['What should', 'we call you?']} />
            <label className="ask__field">
              <span className="sr-only">Your name</span>
              <input
                ref={nameRef}
                className="ask__input"
                type="text"
                name="name"
                autoComplete="given-name"
                autoCapitalize="words"
                spellCheck={false}
                enterKeyHint="next"
                maxLength={NAME_MAX}
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <div className="ask__actions">
              <button type="submit" className="continue-btn" disabled={!trimmedName}>
                Continue
                <ArrowIcon />
              </button>
            </div>
          </form>
        </section>

        {/* The questions — one per step */}
        {onboardingQuestions.map((q, qi) => {
          const index = FIRST_QUESTION_STEP + qi
          const chosen = answers[q.id] ?? []
          return (
            <section
              key={q.id}
              ref={setRef(index)}
              className={`panel panel--ask panel--q-${q.id} ${q.photo ? 'panel--photo' : 'panel--sky'}${active === index ? ' is-active' : ''}`}
              style={q.photo ? ({ '--pos': q.photo.position, '--exposure': q.photo.exposure } as CSSProperties) : undefined}
              aria-labelledby={`h-${q.id}`}
              inert={active !== index}
            >
              {q.photo ? <PanelPhoto photo={q.photo} /> : <Starfield />}

              <form
                className="panel__content ask ask--question"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (chosen.length) goTo(index + 1)
                }}
              >
                {q.eyebrow && <p className="ask__eyebrow">{q.eyebrow}</p>}
                <Heading id={`h-${q.id}`} lines={q.lines} />
                <div className="ask__field">
                  <Choices question={q} selected={chosen} onChange={(next) => answerQuestion(q.id, next)} />
                </div>
                <div className="ask__actions">
                  <button type="submit" className="continue-btn" disabled={!chosen.length}>
                    Continue
                    <ArrowIcon />
                  </button>
                </div>
              </form>
            </section>
          )
        })}

        {/* Enter — the founder's own sunset */}
        <section
          ref={setRef(LAST)}
          className={`panel panel--enter${isLast ? ' is-active' : ''}`}
          aria-label="Enter Flowstate"
          inert={!isLast}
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
              {first && <span className="enter__hello">Welcome, {first}.</span>}
              One private place to become who you intend to be.
            </p>
            <button className="enter-btn" onClick={enter}>
              <span className="enter-btn__glow" aria-hidden="true" />
              <span className="enter-btn__label">
                Enter <em>Flowstate</em>
              </span>
              <span className="enter-btn__icon" aria-hidden="true">
                <ArrowIcon size={18} />
              </span>
            </button>
          </div>
        </section>
      </main>
    </Stage>
  )
}
