import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import type { Habit } from '../content/habits'
import { GENERAL_FOCUS } from '../lib/focus'
import { formatMinutes, type Log } from '../lib/tracker'
import './RangeFocusCard.css'

/**
 * Range focus ring for the Progress page. Shows how focus time over the active range
 * (Weekly / Monthly / Yearly) splits across timed habits, with the total in the middle
 * of the ring. Tap to expand with the same FLIP animation as FocusCard on Today.
 */

const SERIES = ['#e07f45', '#4f9ae6', '#e0699a', '#c48c2c', '#9a86ee', '#27b394']
const GENERAL = '#c9d3e0'
const OTHER = '#6b7385'

const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'
const DURATION = 560

const R = 34
const STROKE = 5.5
const C = 2 * Math.PI * R
const SLICE_GAP = STROKE + 2.5

type Slice = { id: string; label: string; minutes: number; color: string }

function slicesForRange(timed: Habit[], log: Log, startKey: string, endKey: string): Slice[] {
  const totals = new Map<string, number>()

  for (const [day, entry] of Object.entries(log)) {
    if (day < startKey || day > endKey) continue
    for (const [habitId, item] of Object.entries(entry)) {
      if (!item.minutes) continue
      totals.set(habitId, (totals.get(habitId) ?? 0) + item.minutes)
    }
  }

  const slices: Slice[] = []
  let other = 0

  timed.forEach((habit, i) => {
    const minutes = totals.get(habit.id) ?? 0
    if (!minutes) return
    if (i < SERIES.length) slices.push({ id: habit.id, label: habit.label, minutes, color: SERIES[i] })
    else other += minutes
  })

  // Include any minutes logged under habits no longer in `timed` (except General focus)
  const known = new Set(timed.map((h) => h.id))
  known.add(GENERAL_FOCUS)
  for (const [id, minutes] of totals.entries()) {
    if (!known.has(id) && minutes > 0) other += minutes
  }

  if (other) slices.push({ id: 'other', label: 'Other', minutes: other, color: OTHER })

  const general = totals.get(GENERAL_FOCUS) ?? 0
  if (general) slices.push({ id: GENERAL_FOCUS, label: 'General focus', minutes: general, color: GENERAL })

  slices.sort((a, b) => b.minutes - a.minutes)
  return slices
}

function Chevron() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <path d="M6 9.5l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default function RangeFocusCard({
  timed,
  log,
  startKey,
  endKey,
  periodLabel,
}: {
  timed: Habit[]
  log: Log
  startKey: string
  endKey: string
  periodLabel: string
}) {
  const [open, setOpen] = useState(false)
  const cardRef = useRef<HTMLElement>(null)
  const dialRef = useRef<HTMLDivElement>(null)
  const before = useRef<{ card: DOMRect; dial: DOMRect } | null>(null)
  const uid = useId()
  const titleId = `range-focus-title-${uid}`
  const breakdownId = `range-focus-breakdown-${uid}`

  const slices = slicesForRange(timed, log, startKey, endKey)
  const focused = slices.reduce((sum, s) => sum + s.minutes, 0)
  const whole = Math.max(focused, 1)

  const toggle = () => {
    if (cardRef.current && dialRef.current) {
      before.current = {
        card: cardRef.current.getBoundingClientRect(),
        dial: dialRef.current.getBoundingClientRect(),
      }
    }
    setOpen((o) => !o)
  }

  useLayoutEffect(() => {
    const from = before.current
    const card = cardRef.current
    const dial = dialRef.current
    before.current = null
    if (!from || !card || !dial) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const to = { card: card.getBoundingClientRect(), dial: dial.getBoundingClientRect() }
    const timing = { duration: DURATION, easing: EASE }
    card.animate([{ height: `${from.card.height}px` }, { height: `${to.card.height}px` }], timing)
    const dx = from.dial.left - to.dial.left
    const dy = from.dial.top - to.dial.top
    const scale = from.dial.width / to.dial.width
    dial.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${scale})` }, { transform: 'none' }], timing)
  }, [open])

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      toggle()
    }
  }

  let start = 0
  const arcs = slices.map((slice) => {
    const length = (slice.minutes / whole) * C
    const gap = slices.length > 1 ? SLICE_GAP : 0
    const arc = {
      ...slice,
      dash: Math.max(0.01, length - gap),
      offset: -(start + gap / 2),
    }
    start += length
    return arc
  })

  return (
    <section
      ref={cardRef}
      className={`range-focus${open ? ' is-open' : ''}`}
      aria-labelledby={titleId}
    >
      <div
        className="range-focus__hit"
        role="button"
        tabIndex={0}
        aria-expanded={open}
        aria-controls={breakdownId}
        aria-label={open ? 'Hide focus breakdown' : 'Show where your focus time went'}
        onClick={toggle}
        onKeyDown={onKey}
      />

      <div className="range-focus__head">
        <h2 className="range-focus__title" id={titleId}>
          Focus breakdown
        </h2>
        <span className={`range-focus__chevron${open ? ' is-up' : ''}`} aria-hidden="true">
          <Chevron />
        </span>
      </div>

      <div ref={dialRef} className="range-focus__dial">
        <svg className="range-ring" viewBox="0 0 80 80" aria-hidden="true">
          <circle cx="40" cy="40" r={R} className="range-ring__track" />
          {arcs.map((arc) => (
            <circle
              key={arc.id}
              cx="40"
              cy="40"
              r={R}
              className="range-ring__slice"
              style={{
                stroke: arc.color,
                strokeDasharray: `${arc.dash} ${C}`,
                strokeDashoffset: arc.offset,
              }}
            />
          ))}
        </svg>
        <p className="range-focus__center">
          <span className="range-focus__center-value">{focused > 0 ? formatMinutes(focused) : '0 min'}</span>
          <span className="range-focus__center-label">{periodLabel}</span>
        </p>
      </div>

      {open && (
        <div className="range-focus__breakdown" id={breakdownId}>
          {slices.length === 0 ? (
            <p className="range-breakdown__empty">No focus time logged {periodLabel} yet.</p>
          ) : (
            <ul className="range-breakdown" aria-label="Focus time by habit">
              {slices.map((slice, i) => (
                <li key={slice.id} className="range-breakdown__row" style={{ '--i': i } as CSSProperties}>
                  <span className="range-breakdown__swatch" style={{ background: slice.color }} aria-hidden="true" />
                  <span className="range-breakdown__label">{slice.label}</span>
                  <span className="range-breakdown__minutes">{formatMinutes(slice.minutes)}</span>
                  <span className="range-breakdown__share">{Math.round((slice.minutes / focused) * 100)}%</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}
