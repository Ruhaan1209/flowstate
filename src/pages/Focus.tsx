import { useEffect, useState, type CSSProperties } from 'react'
import {
  GENERAL_FOCUS,
  NO_LIMIT_CAP,
  activeStore,
  elapsedMs,
  finish,
  formatTimer,
  limitOf,
  pause,
  resume,
  sessionsStore,
  start,
  type Session,
} from '../lib/focus'
import Postcard from '../components/Postcard'
import { skyGradient, skyName } from '../lib/sky'
import { useStore } from '../lib/store'
import { focusMinutes, focusStreak, formatMinutes } from '../lib/tracker'
import { useHabits, useTracker } from '../lib/useTracker'
import './Focus.css'

/**
 * Focus: pick a timed habit (or General focus) and a length, then a calm countdown.
 * The minutes land on that habit for today, filling the daily focus ring on Today.
 */

const LENGTHS: { minutes: number | null; label: string }[] = [
  { minutes: 15, label: '15 min' },
  { minutes: 25, label: '25 min' },
  { minutes: 45, label: '45 min' },
  { minutes: 60, label: '1 h' },
  { minutes: null, label: 'No limit' },
]

const LAST_KEY = 'flowstate.focusLast'

function readLast(): { habitId?: string; planned?: number | null } {
  try {
    return JSON.parse(localStorage.getItem(LAST_KEY) ?? '{}') ?? {}
  } catch {
    return {}
  }
}

/** Re-renders every `ms` while `on`, for the countdown */
function useNow(on: boolean, ms = 250) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!on) return
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), ms)
    return () => window.clearInterval(id)
  }, [on, ms])
  return now
}

function Flame() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <path
        d="M12 2.8c.4 3-1.6 4.6-3 6.3C7.6 10.8 6.5 12.6 6.5 15a5.5 5.5 0 0 0 11 0c0-2.2-1-3.9-2.2-5.2-.3 1.4-1 2.4-2.1 2.9.6-3.5-.2-7.2-1.2-9.9Z"
        fill="currentColor"
      />
    </svg>
  )
}

/** The countdown ring: fills as the session goes */
function TimerRing({ progress }: { progress: number }) {
  const r = 46
  const c = 2 * Math.PI * r
  return (
    <svg className="timer-ring" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r={r} className="timer-ring__track" />
      <circle cx="50" cy="50" r={r} className="timer-ring__fill" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, progress))} />
    </svg>
  )
}

export default function Focus() {
  const active = useStore(activeStore)
  const allSessions = useStore(sessionsStore)
  const { log, today } = useTracker()
  const { timed, lookup, goal } = useHabits()
  const now = useNow(!!active && !active.pausedAt)

  const choices = [...timed.map((h) => ({ id: h.id, label: h.label })), { id: GENERAL_FOCUS, label: 'General focus' }]
  const [last] = useState(readLast)
  const [habitId, setHabitId] = useState(() =>
    last.habitId && choices.some((c) => c.id === last.habitId) ? last.habitId : choices[0].id,
  )
  const [planned, setPlanned] = useState<number | null>(last.planned === undefined ? 25 : last.planned)
  const [result, setResult] = useState<Session | null>(null)
  const [tooShort, setTooShort] = useState(false)
  const [confirmEnd, setConfirmEnd] = useState(false)

  // If the chosen habit was removed, fall back to the first choice
  const chosen = choices.some((c) => c.id === habitId) ? habitId : choices[0].id
  const labelOf = (id: string) => (id === GENERAL_FOCUS ? 'General focus' : (lookup[id]?.label ?? 'Focus'))

  const focusedToday = focusMinutes(log[today])
  const left = Math.max(0, goal - focusedToday)

  // A session ends itself at its planned length (or the no-limit cap), even if you're on another tab
  useEffect(() => {
    if (!active) return
    const limitMs = limitOf(active) * 60_000
    const check = () => {
      if (elapsedMs(active) < limitMs) return
      // finish() caps the time at the planned length, even if the app was closed long past it
      const session = finish()
      if (session) setResult(session)
    }
    check()
    if (active.pausedAt) return
    const id = window.setTimeout(check, Math.max(0, limitMs - elapsedMs(active)) + 50)
    return () => window.clearTimeout(id)
  }, [active])

  // "End" asks once more before stopping; the second tap must come within a few seconds
  useEffect(() => {
    if (!confirmEnd) return
    const id = window.setTimeout(() => setConfirmEnd(false), 3000)
    return () => window.clearTimeout(id)
  }, [confirmEnd])

  const begin = () => {
    try {
      localStorage.setItem(LAST_KEY, JSON.stringify({ habitId: chosen, planned }))
    } catch {
      /* not remembered next time; no harm */
    }
    setTooShort(false)
    setResult(null)
    start(chosen, planned)
  }

  const end = () => {
    if (!confirmEnd) {
      setConfirmEnd(true)
      return
    }
    setConfirmEnd(false)
    const session = finish()
    if (session) setResult(session)
    else setTooShort(true)
  }

  /* ── Finished ── */
  if (result) {
    const met = focusedToday >= goal
    const streak = focusStreak(log, goal, today)
    return (
      <div className="focus focus--done">
        <div className="focus__glow" style={{ '--p': 1 } as CSSProperties} aria-hidden="true" />
        <div className="done">
          <h1 className="sr-only">
            {formatMinutes(result.minutes)} of {labelOf(result.habitId)} done
          </h1>
          {/* The sky this session reached; the longer the session, the deeper the sunset */}
          <div className="done__card">
            <Postcard
              minutes={result.minutes}
              habitLabel={labelOf(result.habitId)}
              startedAt={result.startedAt}
              dayFocus={focusedToday}
              goal={goal}
              reveal
            />
          </div>
          <p className="done__sky">
            {skyName(result.minutes)} <span>· tap to flip</span>
          </p>
          <div className="done__progress">
            <p className="done__label">
              Daily focus <strong>{formatMinutes(focusedToday)}</strong> of {formatMinutes(goal)}
            </p>
            <div className="done__bar">
              <span style={{ width: `${Math.min(100, (focusedToday / goal) * 100)}%` }} />
            </div>
            <p className={`done__note${met ? ' is-met' : ''}`}>
              {met ? (
                <>
                  Goal reached. <Flame /> {streak}-day streak
                </>
              ) : (
                `${formatMinutes(left)} to go today`
              )}
            </p>
          </div>
          <button type="button" className="focus__primary" onClick={() => setResult(null)}>
            Done
          </button>
        </div>
      </div>
    )
  }

  /* ── Running ── */
  if (active) {
    const limit = limitOf(active)
    const elapsed = elapsedMs(active, now)
    const progress = active.planned ? elapsed / (active.planned * 60_000) : (elapsed % 3_600_000) / 3_600_000
    const shown = active.planned ? active.planned * 60_000 - elapsed : elapsed
    const paused = !!active.pausedAt
    return (
      <div className={`focus focus--running${paused ? ' is-paused' : ''}`}>
        {/* The sunset warms as the session goes on */}
        <div className="focus__glow" style={{ '--p': Math.min(1, active.planned ? progress : elapsed / (limit * 60_000)) } as CSSProperties} aria-hidden="true" />
        <p className="running__label">{paused ? 'Paused' : labelOf(active.habitId)}</p>
        <div className="running__dial">
          <TimerRing progress={progress} />
          <div className="running__readout" role="timer" aria-live="off">
            <span className="running__time">{formatTimer(shown)}</span>
            <span className="running__sub">{active.planned ? `of ${formatMinutes(active.planned)}` : 'No limit'}</span>
          </div>
        </div>
        <div className="running__actions">
          <button type="button" className="focus__primary" onClick={paused ? resume : pause}>
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button type="button" className={`focus__secondary${confirmEnd ? ' is-confirming' : ''}`} onClick={end}>
            {confirmEnd ? 'Tap again to end' : 'End session'}
          </button>
        </div>
        {!active.planned && <p className="running__cap">Stops by itself after {formatMinutes(NO_LIMIT_CAP)}</p>}
      </div>
    )
  }

  /* ── Setup ── */
  const sessions = allSessions[today] ?? []
  return (
    <div className="focus">
      <div className="focus__glow" style={{ '--p': 0 } as CSSProperties} aria-hidden="true" />
      <header className="focus__header">
        <h1 className="focus__title">Focus</h1>
        <p className={`focus__status${left === 0 ? ' is-met' : ''}`}>
          {left === 0 ? 'Goal reached today. Anything more is a bonus.' : `${formatMinutes(left)} left to reach today’s goal`}
        </p>
      </header>

      {tooShort && <p className="focus__toast">That session was under a minute, so it wasn’t counted.</p>}

      <section className="pick" aria-labelledby="pick-what">
        <h2 className="pick__title" id="pick-what">
          What are you focusing on?
        </h2>
        <div className="pick__chips" role="radiogroup" aria-labelledby="pick-what">
          {choices.map((c) => (
            <button key={c.id} type="button" role="radio" aria-checked={chosen === c.id} className={`chip${chosen === c.id ? ' is-on' : ''}`} onClick={() => setHabitId(c.id)}>
              {c.label}
            </button>
          ))}
        </div>
      </section>

      <section className="pick" aria-labelledby="pick-long">
        <h2 className="pick__title" id="pick-long">
          How long?
        </h2>
        <div className="pick__chips" role="radiogroup" aria-labelledby="pick-long">
          {LENGTHS.map((l) => (
            <button key={l.label} type="button" role="radio" aria-checked={planned === l.minutes} className={`chip${planned === l.minutes ? ' is-on' : ''}`} onClick={() => setPlanned(l.minutes)}>
              {l.label}
            </button>
          ))}
        </div>
      </section>

      <button type="button" className="focus__primary focus__start" onClick={begin}>
        Start focus
      </button>

      {sessions.length > 0 && (
        <section className="sessions" aria-labelledby="sessions-title">
          <h2 className="pick__title" id="sessions-title">
            Today’s sessions
          </h2>
          <ul className="sessions__list">
            {[...sessions].reverse().map((s) => (
              <li key={s.startedAt} className="sessions__row">
                <span className="sessions__sky" style={{ background: skyGradient(s.minutes) }} title={skyName(s.minutes)} aria-hidden="true" />
                <span className="sessions__label">{labelOf(s.habitId)}</span>
                <span className="sessions__minutes">{formatMinutes(s.minutes)}</span>
                <span className="sessions__time">
                  {new Date(s.startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
