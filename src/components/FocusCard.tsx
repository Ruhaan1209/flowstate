import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import type { Habit } from '../content/habits'
import { GENERAL_FOCUS } from '../lib/focus'
import type { DayLog } from '../lib/tracker'
import { formatMinutes } from '../lib/tracker'
import './FocusCard.css'

/**
 * Daily focus card. Collapsed, the ring shows progress toward the goal. Tap it and the card
 * opens up: the ring grows into a chart of where today's focus time went, one colour per
 * timed habit, with a list of each habit's time and share below it.
 */

/*
 * Habit colours, in a fixed order. Checked against the dark card (#111a2b) for colour-blind
 * separation between neighbours, lightness and contrast. A habit keeps its colour by its
 * place among your timed habits; past the sixth they share a neutral "Other". Focus
 * sessions not tied to a habit ("General focus") are a soft ice-white of their own.
 */
const SERIES = ['#e07f45', '#4f9ae6', '#e0699a', '#c48c2c', '#9a86ee', '#27b394']
const GENERAL = '#c9d3e0'
const OTHER = '#6b7385'

/** iOS-style easing: quick to start, long soft settle */
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'
const DURATION = 560

const R = 34
const STROKE = 6
const C = 2 * Math.PI * R
/** Space between slices when open; round caps eat half a stroke at each end, so this leaves ~2.5 */
const SLICE_GAP = STROKE + 2.5

type Slice = { id: string; label: string; minutes: number; color: string }

function slicesFor(timed: Habit[], day: DayLog): Slice[] {
  const slices: Slice[] = []
  let other = 0
  timed.forEach((habit, i) => {
    const minutes = day[habit.id]?.minutes ?? 0
    if (!minutes) return
    if (i < SERIES.length) slices.push({ id: habit.id, label: habit.label, minutes, color: SERIES[i] })
    else other += minutes
  })
  if (other) slices.push({ id: 'other', label: 'Other', minutes: other, color: OTHER })
  const general = day[GENERAL_FOCUS]?.minutes ?? 0
  if (general) slices.push({ id: GENERAL_FOCUS, label: 'General focus', minutes: general, color: GENERAL })
  return slices
}

function Chevron() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <path d="M6 9.5l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default function FocusCard({ timed, day, goal }: { timed: Habit[]; day: DayLog; goal: number }) {
  const [open, setOpen] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)
  const dialRef = useRef<HTMLDivElement>(null)
  const before = useRef<{ card: DOMRect; dial: DOMRect } | null>(null)

  const slices = slicesFor(timed, day)
  const focused = slices.reduce((sum, s) => sum + s.minutes, 0)
  const goalMet = focused >= goal
  // Below the goal the ring is out of the goal; past it, the slices fill the whole ring
  const whole = Math.max(goal, focused, 1)

  const toggle = () => {
    if (cardRef.current && dialRef.current) {
      before.current = { card: cardRef.current.getBoundingClientRect(), dial: dialRef.current.getBoundingClientRect() }
    }
    setOpen((o) => !o)
  }

  // FLIP: after the layout switches, play the card's height and the ring's move/grow from where they were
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

  // Lay the slices end to end around the ring
  let start = 0
  const arcs = slices.map((slice) => {
    const length = (slice.minutes / whole) * C
    const gap = open && slices.length > 1 ? SLICE_GAP : 0
    const arc = {
      ...slice,
      dash: Math.max(0.01, length - gap),
      offset: -(start + gap / 2),
    }
    start += length
    return arc
  })
  // Closed, the ring is one colour: ice while working toward the goal, ember once it's met
  const closedColor = goalMet ? 'var(--ember)' : 'var(--ice)'

  const note = goalMet
    ? focused > goal
      ? `Goal reached, ${formatMinutes(focused - goal)} over`
      : 'Goal reached. Streak kept.'
    : timed.length
      ? `${timed.map((h) => h.label).join(', ')} count toward this`
      : 'Focus sessions will count toward this'

  return (
    <section
      ref={cardRef}
      className={`focus-card${open ? ' is-open' : ''}${goalMet ? ' is-met' : ''}`}
      aria-labelledby="focus-title"
    >
      <div
        className="focus-card__hit"
        role="button"
        tabIndex={0}
        aria-expanded={open}
        aria-controls="focus-breakdown"
        aria-label={open ? 'Hide focus breakdown' : 'Show where your focus time went'}
        onClick={toggle}
        onKeyDown={onKey}
      />

      {open && (
        <div className="focus-card__head">
          <h2 className="focus-card__title" id="focus-title">
            Daily focus
          </h2>
          <span className="focus-card__chevron is-up" aria-hidden="true">
            <Chevron />
          </span>
        </div>
      )}

      <div ref={dialRef} className="focus-card__dial">
        <svg className="ring" viewBox="0 0 80 80" aria-hidden="true">
          <circle cx="40" cy="40" r={R} className="ring__track" />
          {arcs.map((arc) => (
            <circle
              key={arc.id}
              cx="40"
              cy="40"
              r={R}
              className="ring__slice"
              style={{
                stroke: open ? arc.color : closedColor,
                strokeDasharray: `${arc.dash} ${C}`,
                strokeDashoffset: arc.offset,
              }}
            />
          ))}
        </svg>
        {open && (
          <p className="focus-card__center">
            <span className="focus-card__center-value">{formatMinutes(focused)}</span>
            <span className="focus-card__center-goal">of {formatMinutes(goal)}</span>
          </p>
        )}
      </div>

      {!open && (
        <div className="focus-card__text">
          <h2 className="focus-card__title" id="focus-title">
            Daily focus
            <span className="focus-card__chevron" aria-hidden="true">
              <Chevron />
            </span>
          </h2>
          <p className="focus-card__value">
            {formatMinutes(focused)} <span>of {formatMinutes(goal)}</span>
          </p>
          <p className="focus-card__note">{note}</p>
        </div>
      )}

      {open && (
        <div className="focus-card__breakdown" id="focus-breakdown">
          {slices.length === 0 ? (
            <p className="breakdown__empty">Log time on a habit and you’ll see how your focus splits up here.</p>
          ) : (
            <ul className="breakdown" aria-label="Focus time by habit">
              {slices.map((slice, i) => (
                <li key={slice.id} className="breakdown__row" style={{ '--i': i } as CSSProperties}>
                  <span className="breakdown__swatch" style={{ background: slice.color }} aria-hidden="true" />
                  <span className="breakdown__label">{slice.label}</span>
                  <span className="breakdown__minutes">{formatMinutes(slice.minutes)}</span>
                  <span className="breakdown__share">{Math.round((slice.minutes / focused) * 100)}%</span>
                </li>
              ))}
              {!goalMet && (
                <li className="breakdown__row is-left" style={{ '--i': slices.length } as CSSProperties}>
                  <span className="breakdown__swatch" aria-hidden="true" />
                  <span className="breakdown__label">Still to go</span>
                  <span className="breakdown__minutes">{formatMinutes(goal - focused)}</span>
                  <span className="breakdown__share" />
                </li>
              )}
            </ul>
          )}
          {goalMet && <p className="breakdown__note">{note}</p>}
        </div>
      )}
    </section>
  )
}
