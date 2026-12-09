import { useContext, useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { OverlayContext } from '../components/overlay'
import { HABITS, focusGoalMinutes, type Habit } from '../content/habits'
import { greeting } from '../lib/greeting'
import { getAnswers, getName } from '../lib/profile'
import {
  focusMinutes,
  focusStreak,
  formatClock,
  formatMinutes,
  habitStreak,
  type HabitEntry,
  type Settings,
} from '../lib/tracker'
import { useTracker } from '../lib/useTracker'
import './Today.css'

/* ─────────────────────────────── Small pieces ─────────────────────────────── */

function Flame({ size = 14 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path
        d="M12 2.8c.4 3-1.6 4.6-3 6.3C7.6 10.8 6.5 12.6 6.5 15a5.5 5.5 0 0 0 11 0c0-2.2-1-3.9-2.2-5.2-.3 1.4-1 2.4-2.1 2.9.6-3.5-.2-7.2-1.2-9.9Z"
        fill="currentColor"
      />
    </svg>
  )
}

function Check() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** Progress ring toward the daily focus goal */
function Ring({ value, goal }: { value: number; goal: number }) {
  const r = 34
  const c = 2 * Math.PI * r
  const pct = Math.min(1, goal ? value / goal : 0)
  return (
    <svg className="ring" viewBox="0 0 80 80" width="80" height="80" aria-hidden="true">
      <circle cx="40" cy="40" r={r} className="ring__track" />
      <circle
        cx="40"
        cy="40"
        r={r}
        className={`ring__fill${pct >= 1 ? ' is-full' : ''}`}
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
      />
    </svg>
  )
}

/** What a habit's row says under its name */
function status(habit: Habit, entry: HabitEntry | undefined, settings: Settings): string {
  switch (habit.kind) {
    case 'timed':
      return entry?.minutes ? formatMinutes(entry.minutes) : habit.hint
    case 'count':
      return `${entry?.count ?? 0} of ${habit.target} ${habit.unit}`
    case 'wake':
      if (entry?.time == null) return `Goal: up by ${formatClock(settings.wakeTarget)}`
      return entry.done ? `Up at ${formatClock(entry.time)}` : `Up at ${formatClock(entry.time)} · goal ${formatClock(settings.wakeTarget)}`
    case 'check':
      return entry?.done ? 'Done' : habit.hint
  }
}

/* ─────────────────────────────── Log sheet ─────────────────────────────── */

const QUICK_MINUTES = [15, 30, 45, 60]
const MAX_MINUTES = 180

function LogSheet({
  habit,
  entry,
  settings,
  onSave,
  onSettings,
  onClose,
}: {
  habit: Habit
  entry: HabitEntry | undefined
  settings: Settings
  onSave: (entry: HabitEntry | null) => void
  onSettings: (next: Settings) => void
  onClose: () => void
}) {
  const [minutes, setMinutes] = useState(entry?.minutes ?? 30)
  const [count, setCount] = useState(entry?.count ?? 0)
  const [time, setTime] = useState(entry?.time ?? settings.wakeTarget)
  const [closing, setClosing] = useState(false)
  const sheetRef = useRef<HTMLDivElement>(null)

  const close = (after?: () => void) => {
    if (closing) return
    setClosing(true)
    window.setTimeout(() => {
      after?.()
      onClose()
    }, 260)
  }

  useEffect(() => {
    sheetRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const save = () => {
    let next: HabitEntry | null = null
    if (habit.kind === 'timed') next = minutes > 0 ? { minutes, done: true } : null
    if (habit.kind === 'count') next = count > 0 ? { count, done: count >= (habit.target ?? 1) } : null
    if (habit.kind === 'wake') next = { time, done: time <= settings.wakeTarget }
    close(() => onSave(next))
  }

  const toClockInput = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  const fromClockInput = (v: string) => {
    const [h, m] = v.split(':').map(Number)
    return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : time
  }
  const shiftTarget = (by: number) => onSettings({ ...settings, wakeTarget: Math.max(4 * 60, Math.min(11 * 60, settings.wakeTarget + by)) })

  return (
    <div className={`sheet-layer${closing ? ' is-closing' : ''}`}>
      <button className="sheet-layer__scrim" aria-label="Close" tabIndex={-1} onClick={() => close()} />
      <div ref={sheetRef} className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabIndex={-1}>
        <span className="sheet__grip" aria-hidden="true" />
        <p className="sheet__eyebrow">{habit.label}</p>
        <h2 className="sheet__title" id="sheet-title">
          {habit.prompt}
        </h2>

        {habit.kind === 'timed' && (
          <div className="sheet__body">
            <p className="sheet__value">
              {minutes ? formatMinutes(minutes) : 'None'}
            </p>
            <input
              className="slider"
              type="range"
              min={0}
              max={MAX_MINUTES}
              step={5}
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
              style={{ '--fill': `${(minutes / MAX_MINUTES) * 100}%` } as CSSProperties}
              aria-label={`Minutes spent: ${habit.label}`}
            />
            <div className="quick">
              {QUICK_MINUTES.map((m) => (
                <button key={m} type="button" className={`quick__chip${minutes === m ? ' is-on' : ''}`} onClick={() => setMinutes(m)}>
                  {formatMinutes(m)}
                </button>
              ))}
            </div>
          </div>
        )}

        {habit.kind === 'count' && (
          <div className="sheet__body">
            <div className="stepper">
              <button type="button" className="stepper__btn" onClick={() => setCount((c) => Math.max(0, c - 1))} aria-label="One less" disabled={count === 0}>
                −
              </button>
              <p className="sheet__value stepper__value" aria-live="polite">
                {count}
                <span> of {habit.target}</span>
              </p>
              <button type="button" className="stepper__btn" onClick={() => setCount((c) => Math.min(30, c + 1))} aria-label="One more">
                +
              </button>
            </div>
          </div>
        )}

        {habit.kind === 'wake' && (
          <div className="sheet__body">
            <input
              className="clock-input"
              type="time"
              value={toClockInput(time)}
              onChange={(e) => setTime(fromClockInput(e.target.value))}
              aria-label="Wake-up time"
            />
            <div className="target">
              <span>Your goal: up by {formatClock(settings.wakeTarget)}</span>
              <span className="target__adjust">
                <button type="button" onClick={() => shiftTarget(-15)} aria-label="Earlier goal by 15 minutes">
                  −
                </button>
                <button type="button" onClick={() => shiftTarget(15)} aria-label="Later goal by 15 minutes">
                  +
                </button>
              </span>
            </div>
          </div>
        )}

        <div className="sheet__actions">
          <button type="button" className="sheet__save" onClick={save}>
            Save
          </button>
          {entry && (
            <button type="button" className="sheet__clear" onClick={() => close(() => onSave(null))}>
              Clear today’s entry
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

/* ─────────────────────────────── Today ─────────────────────────────── */

export default function Today() {
  const overlay = useContext(OverlayContext)
  const [name] = useState(getName)
  const [answers] = useState(getAnswers)
  const { log, today, settings, setEntry, setSettings } = useTracker()
  const [openId, setOpenId] = useState<string | null>(null)

  const habits = (answers.habits ?? []).map((id) => HABITS[id]).filter(Boolean)
  const timed = habits.filter((h) => h.kind === 'timed')
  const goal = focusGoalMinutes(answers.focusTime?.[0])
  const day = log[today] ?? {}
  const focused = focusMinutes(day)
  const dayStreak = focusStreak(log, goal, today)
  const doneCount = habits.filter((h) => day[h.id]?.done).length
  const goalMet = focused >= goal

  const dateLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })
  const open = openId ? HABITS[openId] : null

  const onRow = (habit: Habit) => {
    if (habit.kind === 'check') {
      setEntry(habit.id, day[habit.id]?.done ? null : { done: true })
    } else {
      setOpenId(habit.id)
    }
  }

  return (
    <div className="today">
      <header className="today__header">
        <div>
          <p className="today__date">{dateLabel}</p>
          <h1 className="today__greeting">{greeting(name)}</h1>
        </div>
        <p
          className={`streak-chip${dayStreak ? '' : ' is-cold'}`}
          title="Days in a row you've met your focus goal"
          aria-label={`${dayStreak}-day focus streak`}
        >
          <Flame size={15} />
          {dayStreak}
        </p>
      </header>

      {/* Daily focus: every timed habit's minutes add up toward the goal from onboarding */}
      <section className={`focus-card${goalMet ? ' is-met' : ''}`} aria-labelledby="focus-title">
        <Ring value={focused} goal={goal} />
        <div className="focus-card__text">
          <h2 className="focus-card__title" id="focus-title">
            Daily focus
          </h2>
          <p className="focus-card__value">
            {formatMinutes(focused)} <span>of {formatMinutes(goal)}</span>
          </p>
          <p className="focus-card__note">
            {goalMet
              ? focused > goal
                ? `Goal reached, ${formatMinutes(focused - goal)} over`
                : 'Goal reached. Streak kept.'
              : timed.length
                ? `${timed.map((h) => h.label).join(', ')} count toward this`
                : 'Focus sessions will count toward this'}
          </p>
        </div>
      </section>

      <section className="habits" aria-labelledby="habits-title">
        <div className="habits__head">
          <h2 className="habits__title" id="habits-title">
            Habits
          </h2>
          {habits.length > 0 && (
            <p className="habits__count">
              {doneCount} of {habits.length} done
            </p>
          )}
        </div>

        {habits.length === 0 ? (
          <p className="habits__empty">You haven’t picked any habits yet.</p>
        ) : (
          <ul className="habits__list">
            {habits.map((habit, i) => {
              const entry = day[habit.id]
              const done = !!entry?.done
              const streak = habitStreak(log, habit.id, today)
              return (
                <li key={habit.id} style={{ '--i': i } as CSSProperties}>
                  <button
                    className={`habit${done ? ' is-done' : ''}`}
                    onClick={() => onRow(habit)}
                    aria-pressed={habit.kind === 'check' ? done : undefined}
                  >
                    <span className="habit__text">
                      <span className="habit__label">{habit.label}</span>
                      <span className="habit__status">
                        {status(habit, entry, settings)}
                        {streak >= 2 && (
                          <span className="habit__streak" aria-label={`${streak}-day streak`}>
                            <Flame size={11} />
                            {streak}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="habit__mark" aria-hidden="true">
                      <Check />
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {open &&
        overlay &&
        createPortal(
          <LogSheet
            key={open.id}
            habit={open}
            entry={day[open.id]}
            settings={settings}
            onSave={(entry) => setEntry(open.id, entry)}
            onSettings={setSettings}
            onClose={() => setOpenId(null)}
          />,
          overlay,
        )}
    </div>
  )
}
