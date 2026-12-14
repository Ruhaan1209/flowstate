import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { OverlayContext } from '../components/overlay'
import Postcard, { PostcardArt } from '../components/Postcard'
import { GENERAL_FOCUS, sessionsStore, type Session } from '../lib/focus'
import { skyName } from '../lib/sky'
import { useStore } from '../lib/store'
import { focusMinutes, focusStreak, formatMinutes, shiftDays } from '../lib/tracker'
import { useHabits, useTracker } from '../lib/useTracker'
import './Progress.css'

/**
 * Progress: a GitHub-style activity grid with three ranges:
 * - Weekly: from the start of the current week (Sun) through today
 * - Monthly: the last 30 days, aligned to a Sun–Sat grid
 * - Yearly: the last 53 weeks (Sun–Sat columns), scrollable
 *
 * Below the grid sits a horizontal strip of sunset postcards earned from Focus sessions
 * in the active range. Tap any postcard to inspect and flip it.
 */

const WEEKS = 53
const DAY_LABELS: (string | null)[] = [null, 'Mon', null, 'Wed', null, 'Fri', null]
const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

type Range = 'weekly' | 'monthly' | 'yearly'
const RANGES: { id: Range; label: string }[] = [
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
]

type Cell = {
  key: string
  date: Date
  outside: boolean
}

type DaySession = Session & { day: string }

function parseKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function buildYear(todayKey: string): { weeks: Cell[][]; months: { col: number; label: string }[]; startKey: string } {
  const todayDow = parseKey(todayKey).getDay()
  const endOffset = 6 - todayDow
  const startKey = shiftDays(todayKey, endOffset - (WEEKS * 7 - 1))

  const weeks: Cell[][] = []
  const months: { col: number; label: string }[] = []
  let lastMonth = -1

  for (let w = 0; w < WEEKS; w++) {
    const col: Cell[] = []
    for (let dow = 0; dow < 7; dow++) {
      const key = shiftDays(startKey, w * 7 + dow)
      col.push({ key, date: parseKey(key), outside: key > todayKey })
    }

    const firstOfMonth = col.find((c) => !c.outside && c.date.getDate() === 1)
    if (firstOfMonth) {
      const monthIdx = firstOfMonth.date.getMonth()
      if (monthIdx !== lastMonth) {
        const prev = months[months.length - 1]
        if (!prev || w - prev.col >= 3) {
          months.push({
            col: w,
            label: firstOfMonth.date.toLocaleDateString(undefined, { month: 'short' }),
          })
        }
        lastMonth = monthIdx
      }
    } else if (w === 0) {
      lastMonth = col[0].date.getMonth()
      months.push({
        col: 0,
        label: col[0].date.toLocaleDateString(undefined, { month: 'short' }),
      })
    }

    weeks.push(col)
  }

  return { weeks, months, startKey }
}

/** Last 30 days inclusive, aligned to Sun–Sat rows */
function buildMonth(todayKey: string): { cells: Cell[]; startKey: string; startDate: Date; endDate: Date } {
  const startKey = shiftDays(todayKey, -29)
  const startDate = parseKey(startKey)
  const endDate = parseKey(todayKey)

  const gridStartKey = shiftDays(startKey, -startDate.getDay())
  const gridEndKey = shiftDays(todayKey, 6 - endDate.getDay())

  const cells: Cell[] = []
  let cursor = gridStartKey
  while (cursor <= gridEndKey) {
    cells.push({
      key: cursor,
      date: parseKey(cursor),
      outside: cursor < startKey || cursor > todayKey,
    })
    cursor = shiftDays(cursor, 1)
  }

  return { cells, startKey, startDate, endDate }
}

/** Start of the current week (Sun) through today, with the rest of the week as upcoming slots */
function buildWeek(todayKey: string): { cells: Cell[]; startKey: string; startDate: Date; endDate: Date } {
  const endDate = parseKey(todayKey)
  const sundayKey = shiftDays(todayKey, -endDate.getDay())
  const startDate = parseKey(sundayKey)

  const cells: Cell[] = []
  for (let i = 0; i < 7; i++) {
    const key = shiftDays(sundayKey, i)
    cells.push({
      key,
      date: parseKey(key),
      outside: key > todayKey,
    })
  }

  return { cells, startKey: sundayKey, startDate, endDate }
}

function levelFor(minutes: number, goal: number): 0 | 1 | 2 | 3 | 4 {
  if (minutes <= 0) return 0
  const ratio = minutes / Math.max(1, goal)
  if (ratio < 0.5) return 1
  if (ratio < 1) return 2
  if (ratio < 1.5) return 3
  return 4
}

function formatSpan(start: Date, end: Date): string {
  const fmt = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  return start.getTime() === end.getTime() ? fmt(end) : `${fmt(start)} – ${fmt(end)}`
}

function emptyHeading(range: Range): string {
  if (range === 'weekly') return 'No postcards this week yet'
  if (range === 'monthly') return 'No postcards this month yet'
  return 'No postcards yet'
}

function rangeLabel(range: Range): string {
  if (range === 'weekly') return 'Focused this week'
  if (range === 'monthly') return 'Focused this month'
  return 'Focused this year'
}

function Flame({ size = 17 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path
        d="M12 2.8c.4 3-1.6 4.6-3 6.3C7.6 10.8 6.5 12.6 6.5 15a5.5 5.5 0 0 0 11 0c0-2.2-1-3.9-2.2-5.2-.3 1.4-1 2.4-2.1 2.9.6-3.5-.2-7.2-1.2-9.9Z"
        fill="currentColor"
      />
    </svg>
  )
}

export default function Progress() {
  const { log, today } = useTracker()
  const { goal, lookup } = useHabits()
  const allSessions = useStore(sessionsStore)
  const overlay = useContext(OverlayContext)
  const [range, setRange] = useState<Range>('yearly')
  const [inspected, setInspected] = useState<DaySession | null>(null)
  const scrollerRef = useRef<HTMLDivElement>(null)

  const year = useMemo(() => buildYear(today), [today])
  const month = useMemo(() => buildMonth(today), [today])
  const week = useMemo(() => buildWeek(today), [today])

  const labelOf = (id: string) => (id === GENERAL_FOCUS ? 'General focus' : (lookup[id]?.label ?? 'Focus'))
  const startKey = range === 'weekly' ? week.startKey : range === 'monthly' ? month.startKey : year.startKey
  const streak = focusStreak(log, goal, today)

  // Total focus minutes in the selected range
  const totalMinutes = useMemo(() => {
    let sum = 0
    for (const [day, entry] of Object.entries(log)) {
      if (day < startKey || day > today) continue
      sum += focusMinutes(entry)
    }
    return sum
  }, [log, startKey, today])

  // Sessions in the selected range, newest first
  const postcards = useMemo<DaySession[]>(() => {
    const items: DaySession[] = []
    for (const [day, list] of Object.entries(allSessions)) {
      if (day < startKey || day > today) continue
      for (const s of list) items.push({ ...s, day })
    }
    items.sort((a, b) => b.startedAt - a.startedAt)
    return items
  }, [allSessions, startKey, today])

  // Start the yearly grid scrolled to the right so the most recent weeks are in view
  useEffect(() => {
    if (range !== 'yearly') return
    const el = scrollerRef.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [today, range])

  // Escape closes the inspected postcard
  useEffect(() => {
    if (!inspected) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setInspected(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [inspected])

  const describe = (cell: Cell, minutes: number) => {
    const dateLabel = cell.date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
    return minutes > 0 ? `${dateLabel} · ${formatMinutes(minutes)}` : `${dateLabel} · No focus logged`
  }

  return (
    <div className="progress">
      <header className="progress__header">
        <h1 className="progress__title">Progress</h1>
        <p
          className={`progress-streak${streak === 0 ? ' is-cold' : ''}`}
          aria-label={streak === 1 ? '1-day focus streak' : `${streak}-day focus streak`}
        >
          <Flame />
          <span>{streak}</span>
        </p>
      </header>

      <div className="progress__ranges" role="radiogroup" aria-label="Time range">
        {RANGES.map((r) => (
          <button
            key={r.id}
            type="button"
            role="radio"
            aria-checked={range === r.id}
            className={`range-btn${range === r.id ? ' is-on' : ''}`}
            onClick={() => setRange(r.id)}
          >
            {r.label}
          </button>
        ))}
      </div>

      <section className="grid-card" aria-label="Focus activity grid">
          <div className="grid-stage">
            {range === 'yearly' && (
              <div ref={scrollerRef} className="grid-scroller">
                <div className="grid-inner">
                  <div className="grid-months" aria-hidden="true">
                    {year.months.map((m) => (
                      <span key={`${m.col}-${m.label}`} className="grid-months__label" style={{ gridColumnStart: m.col + 1 }}>
                        {m.label}
                      </span>
                    ))}
                  </div>

                  <div className="grid-body">
                    <div className="grid-days" aria-hidden="true">
                      {DAY_LABELS.map((label, i) => (
                        <span key={i} className="grid-days__label">
                          {label ?? ''}
                        </span>
                      ))}
                    </div>

                    <div className="grid-cells" role="grid" aria-label="Daily focus over the past year">
                      {year.weeks.map((col, w) => (
                        <div key={w} className="grid-col" role="rowgroup">
                          {col.map((cell) => {
                            if (cell.outside) {
                              return <span key={cell.key} className="grid-cell is-future" aria-hidden="true" />
                            }
                            const minutes = focusMinutes(log[cell.key])
                            const level = levelFor(minutes, goal)
                            const desc = describe(cell, minutes)
                            return (
                              <span
                                key={cell.key}
                                role="gridcell"
                                className={`grid-cell is-l${level}${cell.key === today ? ' is-today' : ''}`}
                                title={desc}
                                aria-label={desc}
                              />
                            )
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {range === 'monthly' && (
              <div className="grid-cal grid-cal--month">
                <div className="grid-weekdays" aria-hidden="true">
                  {WEEKDAY_SHORT.map((d) => (
                    <span key={d}>{d[0]}</span>
                  ))}
                </div>
                <div className="grid-cal__cells" role="grid" aria-label="Daily focus over the last month">
                  {month.cells.map((cell) => {
                    if (cell.outside) {
                      return <span key={cell.key} className="grid-tile is-outside" aria-hidden="true" />
                    }
                    const minutes = focusMinutes(log[cell.key])
                    const level = levelFor(minutes, goal)
                    const desc = describe(cell, minutes)
                    return (
                      <span
                        key={cell.key}
                        role="gridcell"
                        className={`grid-tile is-l${level}${cell.key === today ? ' is-today' : ''}`}
                        title={desc}
                        aria-label={desc}
                      />
                    )
                  })}
                </div>
              </div>
            )}

            {range === 'weekly' && (
              <div className="grid-cal grid-cal--week">
                <div className="grid-weekdays" aria-hidden="true">
                  {WEEKDAY_SHORT.map((d) => (
                    <span key={d}>{d}</span>
                  ))}
                </div>
                <div className="grid-cal__cells" role="grid" aria-label="Daily focus this week">
                  {week.cells.map((cell) => {
                    if (cell.outside) {
                      return <span key={cell.key} className="grid-tile is-upcoming" aria-hidden="true" />
                    }
                    const minutes = focusMinutes(log[cell.key])
                    const level = levelFor(minutes, goal)
                    const desc = describe(cell, minutes)
                    return (
                      <span
                        key={cell.key}
                        role="gridcell"
                        className={`grid-tile is-l${level}${cell.key === today ? ' is-today' : ''}`}
                        title={desc}
                        aria-label={desc}
                      />
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="grid-footer">
            <span className="grid-span">
              {range === 'weekly'
                ? formatSpan(week.startDate, week.endDate)
                : range === 'monthly'
                  ? formatSpan(month.startDate, month.endDate)
                  : ''}
            </span>
            <div className="grid-legend" aria-hidden="true">
              <span>Less</span>
              <span className="grid-cell is-l0" />
              <span className="grid-cell is-l1" />
              <span className="grid-cell is-l2" />
              <span className="grid-cell is-l3" />
              <span className="grid-cell is-l4" />
              <span>More</span>
            </div>
          </div>
        </section>

        <div className="progress__mid">
          <div className="progress-total">
            <p className="progress-total__value">{totalMinutes > 0 ? formatMinutes(totalMinutes) : '0 min'}</p>
            <p className="progress-total__label">{rangeLabel(range)}</p>
          </div>
        </div>

        <section className="postcards" aria-labelledby="postcards-title">
          <div className="postcards__head">
            <h2 className="postcards__title" id="postcards-title">
              Postcards
            </h2>
            {postcards.length > 0 && (
              <span className="postcards__count">
                {postcards.length} {postcards.length === 1 ? 'sky' : 'skies'}
              </span>
            )}
          </div>

          {postcards.length > 0 ? (
            <>
              <div className="postcards__strip">
                {postcards.map((s) => (
                  <button
                    key={s.startedAt}
                    type="button"
                    className="postcards__item"
                    onClick={() => setInspected(s)}
                    aria-label={`Inspect ${skyName(s.minutes)} postcard: ${formatMinutes(s.minutes)} of ${labelOf(s.habitId)}`}
                  >
                    <PostcardArt minutes={s.minutes} habitLabel={labelOf(s.habitId)} startedAt={s.startedAt} />
                  </button>
                ))}
              </div>
              {postcards.length > 3 && <p className="postcards__hint">Swipe to view all</p>}
            </>
          ) : (
          <div className="postcards__empty">
            <span className="postcards__empty-swatch" aria-hidden="true" />
            <div>
              <p className="postcards__empty-title">{emptyHeading(range)}</p>
              <p className="postcards__empty-sub">Finish a Focus session to collect a sunset sky.</p>
            </div>
          </div>
        )}
      </section>

      {inspected &&
        overlay &&
        createPortal(
          <div className="postcard-modal" role="dialog" aria-modal="true" aria-label="Sunset postcard">
            <button type="button" className="postcard-modal__scrim" aria-label="Close" onClick={() => setInspected(null)} />
            <div className="postcard-modal__body">
              <div className="postcard-modal__card">
                <Postcard
                  minutes={inspected.minutes}
                  habitLabel={labelOf(inspected.habitId)}
                  startedAt={inspected.startedAt}
                  dayFocus={focusMinutes(log[inspected.day])}
                  goal={goal}
                  reveal
                />
              </div>
              <p className="postcard-modal__hint">
                {skyName(inspected.minutes)} <span>· tap to flip</span>
              </p>
              <button type="button" className="postcard-modal__close" onClick={() => setInspected(null)}>
                Close
              </button>
            </div>
          </div>,
          overlay,
        )}
    </div>
  )
}
