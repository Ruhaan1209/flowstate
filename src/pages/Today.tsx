import { useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { OverlayContext } from '../components/overlay'
import { HABITS, HABIT_GROUPS, focusGoalMinutes, type Habit } from '../content/habits'
import { getCustomHabits, makeCustomHabit, saveCustomHabits, type CustomKind } from '../lib/customHabits'
import { greeting } from '../lib/greeting'
import { getAnswers, getName, saveAnswers } from '../lib/profile'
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

/* ─────────────────────────────── Sheet shell ─────────────────────────────── */

/**
 * A bottom sheet with a scrim. Escape, the scrim, or calling close() slides it away;
 * `after` runs once it's gone so the screen behind doesn't change mid-animation.
 */
function Sheet({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: (close: (after?: () => void) => void) => ReactNode
}) {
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

  return (
    <div className={`sheet-layer${closing ? ' is-closing' : ''}`}>
      <button className="sheet-layer__scrim" aria-label="Close" tabIndex={-1} onClick={() => close()} />
      <div ref={sheetRef} className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabIndex={-1}>
        <span className="sheet__grip" aria-hidden="true" />
        <h2 className="sheet__title" id="sheet-title">
          {title}
        </h2>
        {children(close)}
      </div>
    </div>
  )
}

/* ─────────────────────────────── Log sheet ─────────────────────────────── */

/** Wake-up times offered, every 15 minutes from 4:00 AM to noon */
const WAKE_TIMES = Array.from({ length: (12 * 60 - 4 * 60) / 15 + 1 }, (_, i) => 4 * 60 + i * 15)

/**
 * Pick a wake-up time with one tap: a swipeable row of times 15 minutes apart,
 * opened centred on the current choice. The goal time carries a small dot.
 */
function WakeTimes({ time, goal, onPick }: { time: number; goal: number; onPick: (t: number) => void }) {
  const rowRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const row = rowRef.current
    const chip = row?.querySelector<HTMLElement>('.is-on') ?? row?.querySelector<HTMLElement>('.is-goal')
    if (row && chip) row.scrollLeft = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2
  }, [])

  const diff = time - goal
  const note = diff <= 0 ? (diff === 0 ? 'Right on your goal' : `${formatMinutes(-diff)} before your goal`) : `${formatMinutes(diff)} after your goal`

  return (
    <>
      <p className="sheet__value wake__value" aria-live="polite">
        {formatClock(time)}
      </p>
      <p className={`wake__note${diff <= 0 ? ' is-ok' : ''}`}>{note}</p>
      <div ref={rowRef} className="wake__times" role="radiogroup" aria-label="Wake-up time">
        {WAKE_TIMES.map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={t === time}
            className={`quick__chip wake__chip${t === time ? ' is-on' : ''}${t === goal ? ' is-goal' : ''}`}
            onClick={(e) => {
              onPick(t)
              e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
            }}
          >
            {formatClock(t)}
          </button>
        ))}
      </div>
    </>
  )
}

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

  const entryFor = (): HabitEntry | null => {
    let next: HabitEntry | null = null
    if (habit.kind === 'timed') next = minutes > 0 ? { minutes, done: true } : null
    if (habit.kind === 'count') next = count > 0 ? { count, done: count >= (habit.target ?? 1) } : null
    if (habit.kind === 'wake') next = { time, done: time <= settings.wakeTarget }
    return next
  }

  const shiftTarget = (by: number) => onSettings({ ...settings, wakeTarget: Math.max(4 * 60, Math.min(11 * 60, settings.wakeTarget + by)) })

  return (
    <Sheet title={habit.prompt} onClose={onClose}>
      {(close) => (
      <>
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
              <button type="button" className="stepper__btn" onClick={() => setCount((c) => Math.min(Math.max(30, (habit.target ?? 1) * 3), c + 1))} aria-label="One more">
                +
              </button>
            </div>
          </div>
        )}

        {habit.kind === 'wake' && (
          <div className="sheet__body">
            <WakeTimes time={time} goal={settings.wakeTarget} onPick={setTime} />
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
          <button type="button" className="sheet__save" onClick={() => { const next = entryFor(); close(() => onSave(next)) }}>
            Save
          </button>
          {entry && (
            <button type="button" className="sheet__clear" onClick={() => close(() => onSave(null))}>
              Clear today’s entry
            </button>
          )}
        </div>
      </>
      )}
    </Sheet>
  )
}

/* ─────────────────────────────── Add habits sheet ─────────────────────────────── */

/** One line on how a habit is tracked, shown in the library */
function howTracked(habit: Habit): string {
  switch (habit.kind) {
    case 'timed':
      return 'Timed · adds to daily focus'
    case 'count':
      return `${habit.target} ${habit.unit} a day`
    case 'wake':
      return 'Log what time you got up'
    case 'check':
      return 'One tap a day'
  }
}

const TRACK_OPTIONS: { kind: CustomKind; label: string; note: string }[] = [
  { kind: 'timed', label: 'Time', note: 'Adds to daily focus' },
  { kind: 'count', label: 'Count', note: 'Like 10 pages' },
  { kind: 'check', label: 'One tap', note: 'Did it or didn’t' },
]

function LibraryRow({ habit, on, onToggle }: { habit: Habit; on: boolean; onToggle: () => void }) {
  return (
    <li>
      <button type="button" className={`habit library__item${on ? ' is-done' : ''}`} aria-pressed={on} onClick={onToggle}>
        <span className="habit__text">
          <span className="habit__label">{habit.label}</span>
          <span className="habit__status">{howTracked(habit)}</span>
        </span>
        <span className="habit__mark" aria-hidden="true">
          <Check />
        </span>
      </button>
    </li>
  )
}

/**
 * Pick from the library (grouped, only habits not added yet), or switch to
 * "Create your own": a name and how to track it.
 */
function AddHabitsSheet({
  added,
  custom,
  onAdd,
  onCreate,
  onClose,
}: {
  added: string[]
  custom: Habit[]
  onAdd: (ids: string[]) => void
  onCreate: (habit: Habit) => void
  onClose: () => void
}) {
  const [mode, setMode] = useState<'library' | 'create'>('library')
  const [picked, setPicked] = useState<string[]>([])
  const [name, setName] = useState('')
  const [kind, setKind] = useState<CustomKind>('timed')
  const [target, setTarget] = useState(10)
  const [unit, setUnit] = useState('')
  const nameRef = useRef<HTMLInputElement>(null)

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const notAdded = (h: Habit) => !added.includes(h.id)
  const sections = [
    ...HABIT_GROUPS.map((group) => ({ title: group, habits: Object.values(HABITS).filter((h) => h.group === group && notAdded(h)) })),
    { title: 'Your own', habits: custom.filter(notAdded) },
  ].filter((section) => section.habits.length)

  useEffect(() => {
    if (mode === 'create') nameRef.current?.focus({ preventScroll: true })
  }, [mode])

  const canCreate = name.trim().length > 0

  return (
    <Sheet title={mode === 'library' ? 'Add a habit' : 'Create your own'} onClose={onClose}>
      {(close) =>
        mode === 'library' ? (
          <>
            <div className="library">
              {sections.length === 0 && <p className="library__empty">You’ve added every habit in the library.</p>}
              {sections.map((section) => (
                <section key={section.title} className="library__group" aria-label={section.title}>
                  <h3 className="library__heading">{section.title}</h3>
                  <ul className="library__list">
                    {section.habits.map((habit) => (
                      <LibraryRow key={habit.id} habit={habit} on={picked.includes(habit.id)} onToggle={() => toggle(habit.id)} />
                    ))}
                  </ul>
                </section>
              ))}
              <button type="button" className="library__create" onClick={() => setMode('create')}>
                <span className="library__create-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="14" height="14">
                    <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                  </svg>
                </span>
                Create your own
              </button>
            </div>
            <div className="sheet__actions">
              <button type="button" className="sheet__save" disabled={!picked.length} onClick={() => close(() => onAdd(picked))}>
                {picked.length > 1 ? `Add ${picked.length} habits` : 'Add habit'}
              </button>
            </div>
          </>
        ) : (
          <form
            className="create"
            onSubmit={(e) => {
              e.preventDefault()
              if (!canCreate) return
              const habit = makeCustomHabit(name, kind, target, unit)
              close(() => onCreate(habit))
            }}
          >
            <label className="create__label" htmlFor="habit-name">
              Name
            </label>
            <input
              ref={nameRef}
              id="habit-name"
              className="create__input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Practice guitar"
              maxLength={32}
              autoComplete="off"
              enterKeyHint="done"
            />

            <p className="create__label" id="track-label">
              How will you track it?
            </p>
            <div className="create__kinds" role="radiogroup" aria-labelledby="track-label">
              {TRACK_OPTIONS.map((option) => (
                <button
                  key={option.kind}
                  type="button"
                  role="radio"
                  aria-checked={kind === option.kind}
                  className={`create__kind${kind === option.kind ? ' is-on' : ''}`}
                  onClick={() => setKind(option.kind)}
                >
                  <span className="create__kind-label">{option.label}</span>
                  <span className="create__kind-note">{option.note}</span>
                </button>
              ))}
            </div>

            {kind === 'count' && (
              <div className="create__target">
                <div className="stepper stepper--small">
                  <button type="button" className="stepper__btn" onClick={() => setTarget((t) => Math.max(1, t - 1))} aria-label="Lower daily target" disabled={target <= 1}>
                    −
                  </button>
                  <p className="stepper__value" aria-live="polite">
                    {target}
                  </p>
                  <button type="button" className="stepper__btn" onClick={() => setTarget((t) => Math.min(100, t + 1))} aria-label="Raise daily target">
                    +
                  </button>
                </div>
                <input
                  className="create__input create__unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="times"
                  maxLength={16}
                  aria-label="What you're counting, like pages or push-ups"
                  autoComplete="off"
                />
                <span className="create__per-day">a day</span>
              </div>
            )}

            <div className="sheet__actions">
              <button type="submit" className="sheet__save" disabled={!canCreate}>
                Create habit
              </button>
              <button type="button" className="sheet__clear" onClick={() => setMode('library')}>
                Back to the library
              </button>
            </div>
          </form>
        )
      }
    </Sheet>
  )
}

/* ─────────────────────────────── Today ─────────────────────────────── */

export default function Today() {
  const overlay = useContext(OverlayContext)
  const [name] = useState(getName)
  const [answers, setAnswers] = useState(getAnswers)
  const { log, today, settings, setEntry, setSettings } = useTracker()
  const [openId, setOpenId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const [custom, setCustom] = useState(getCustomHabits)
  const lookup: Record<string, Habit> = { ...HABITS, ...Object.fromEntries(custom.map((h) => [h.id, h])) }

  const habitIds = answers.habits ?? []
  const habits = habitIds.map((id) => lookup[id]).filter(Boolean)
  // The habit list lives with the onboarding answers, so adding one here is the same as having picked it then
  const addHabits = (ids: string[]) => {
    const next = { ...answers, habits: [...habitIds, ...ids.filter((id) => !habitIds.includes(id))] }
    setAnswers(next)
    saveAnswers(next)
  }
  const createHabit = (habit: Habit) => {
    const nextCustom = [...custom, habit]
    setCustom(nextCustom)
    saveCustomHabits(nextCustom)
    addHabits([habit.id])
  }
  const timed = habits.filter((h) => h.kind === 'timed')
  const goal = focusGoalMinutes(answers.focusTime?.[0])
  const day = log[today] ?? {}
  const focused = focusMinutes(day)
  const dayStreak = focusStreak(log, goal, today)
  const doneCount = habits.filter((h) => day[h.id]?.done).length
  const goalMet = focused >= goal

  const dateLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })
  const open = openId ? lookup[openId] : null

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
          <div className="habits__title-row">
            <h2 className="habits__title" id="habits-title">
              Habits
            </h2>
            <button type="button" className="habits__add" onClick={() => setAdding(true)} aria-label="Add a habit">
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          {habits.length > 0 && (
            <p className="habits__count">
              {doneCount} of {habits.length} done
            </p>
          )}
        </div>

        {habits.length === 0 ? (
          <p className="habits__empty">No habits yet. Tap + to add one.</p>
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

      {adding &&
        overlay &&
        createPortal(
          <AddHabitsSheet added={habitIds} custom={custom} onAdd={addHabits} onCreate={createHabit} onClose={() => setAdding(false)} />,
          overlay,
        )}
    </div>
  )
}
