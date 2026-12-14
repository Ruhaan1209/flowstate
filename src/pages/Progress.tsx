import { useEffect, useMemo, useRef, useState } from 'react'
import { focusMinutes, formatMinutes, shiftDays } from '../lib/tracker'
import { useHabits, useTracker } from '../lib/useTracker'
import './Progress.css'

/**
 * Progress: a plain GitHub-style activity grid covering the last 52 weeks (plus the current week).
 * Columns are weeks (Sun–Sat), rows are days of the week, and each cell's intensity reflects
 * that day's logged focus minutes relative to the daily goal.
 */

const WEEKS = 53
const DAY_LABELS: (string | null)[] = [null, 'Mon', null, 'Wed', null, 'Fri', null]

type Range = 'monthly' | 'weekly'
const RANGES: { id: Range; label: string }[] = [
  { id: 'monthly', label: 'Monthly' },
  { id: 'weekly', label: 'Weekly' },
]

type Cell = {
  key: string
  date: Date
  future: boolean
}

function buildCalendar(todayKey: string): { weeks: Cell[][]; months: { col: number; label: string }[] } {
  const [y, m, d] = todayKey.split('-').map(Number)
  const todayDate = new Date(y, m - 1, d)
  const todayDow = todayDate.getDay() // 0 = Sun ... 6 = Sat

  // End on Saturday of the current week so every column has 7 rows
  const endOffset = 6 - todayDow
  const totalDays = WEEKS * 7
  const startKey = shiftDays(todayKey, endOffset - (totalDays - 1))

  const weeks: Cell[][] = []
  const months: { col: number; label: string }[] = []
  let lastMonth = -1

  for (let w = 0; w < WEEKS; w++) {
    const col: Cell[] = []
    for (let dow = 0; dow < 7; dow++) {
      const key = shiftDays(startKey, w * 7 + dow)
      const [cy, cm, cd] = key.split('-').map(Number)
      const date = new Date(cy, cm - 1, cd)
      const future = key > todayKey
      col.push({ key, date, future })
    }

    // Label the month on the first week where a new month begins (using the first day of that week, or the 1st of the month)
    const firstOfMonth = col.find((c) => !c.future && c.date.getDate() === 1)
    if (firstOfMonth) {
      const monthIdx = firstOfMonth.date.getMonth()
      if (monthIdx !== lastMonth) {
        // Avoid overlapping labels if the previous label is right next door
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

  return { weeks, months }
}

function levelFor(minutes: number, goal: number): 0 | 1 | 2 | 3 | 4 {
  if (minutes <= 0) return 0
  const ratio = minutes / Math.max(1, goal)
  if (ratio < 0.5) return 1
  if (ratio < 1) return 2
  if (ratio < 1.5) return 3
  return 4
}

export default function Progress() {
  const { log, today } = useTracker()
  const { goal } = useHabits()
  const [range, setRange] = useState<Range>('monthly')
  const scrollerRef = useRef<HTMLDivElement>(null)

  const { weeks, months } = useMemo(() => buildCalendar(today), [today])

  // Start scrolled to the right so the most recent weeks (including today) are in view
  useEffect(() => {
    const el = scrollerRef.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [today])

  return (
    <div className="progress">
      <header className="progress__header">
        <h1 className="progress__title">Progress</h1>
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
        <div ref={scrollerRef} className="grid-scroller">
          <div className="grid-inner">
            <div className="grid-months" aria-hidden="true">
              {months.map((m) => (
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
                {weeks.map((week, w) => (
                  <div key={w} className="grid-col" role="rowgroup">
                    {week.map((cell) => {
                      if (cell.future) {
                        return <span key={cell.key} className="grid-cell is-future" aria-hidden="true" />
                      }
                      const minutes = focusMinutes(log[cell.key])
                      const level = levelFor(minutes, goal)
                      const dateLabel = cell.date.toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })
                      const desc = minutes > 0 ? `${dateLabel} · ${formatMinutes(minutes)}` : `${dateLabel} · No focus logged`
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

        <div className="grid-legend" aria-hidden="true">
          <span>Less</span>
          <span className="grid-cell is-l0" />
          <span className="grid-cell is-l1" />
          <span className="grid-cell is-l2" />
          <span className="grid-cell is-l3" />
          <span className="grid-cell is-l4" />
          <span>More</span>
        </div>
      </section>
    </div>
  )
}
