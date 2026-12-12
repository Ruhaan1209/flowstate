import { useId, useMemo, useState } from 'react'
import { formatMinutes } from '../lib/tracker'
import { seeded, skyFor } from '../lib/sky'
import './Postcard.css'

/**
 * A sunset postcard: the sky a focus session earned. Tap to flip it over and see the details.
 * Drawn as SVG at 200 × 260 and scaled to whatever width it's given.
 */

const W = 200
const H = 260
const HORIZON = 182

type Props = {
  minutes: number
  habitLabel: string
  startedAt: number
  /** That day's total focus and goal, for the back */
  dayFocus?: number
  goal?: number
  /** Animate in, for the moment a session finishes */
  reveal?: boolean
}

export function PostcardArt({ minutes, habitLabel, startedAt, showText = true }: { minutes: number; habitLabel: string; startedAt: number; showText?: boolean }) {
  const uid = useId().replace(/:/g, '')
  const sky = skyFor(minutes)

  // Details that vary from card to card, fixed per session
  const detail = useMemo(() => {
    const rand = seeded(startedAt)
    const sunX = 60 + rand() * 80
    const stars = Array.from({ length: 22 }, () => ({ x: rand() * W, y: rand() * HORIZON * 0.62, r: 0.4 + rand() * 0.8, o: 0.35 + rand() * 0.65 }))
    const clouds = Array.from({ length: 3 }, () => ({ x: rand() * W, y: HORIZON * (0.25 + rand() * 0.5), w: 40 + rand() * 70, h: 1.6 + rand() * 2.2 }))
    return { sunX, stars, clouds }
  }, [startedAt])

  const sunY = sky.sunY * HORIZON
  const set = sunY > HORIZON - 4
  const glowY = Math.min(sunY, HORIZON)
  // Light on the water fades once the sun is down
  const reflect = Math.max(0, Math.min(1, 1.25 - sky.depth * 1.6))
  const date = new Date(startedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  const id = (name: string) => `${name}-${uid}`

  return (
    <svg className="postcard__art" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${sky.name} postcard: ${formatMinutes(minutes)} of ${habitLabel}`}>
      <defs>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky.top} />
          <stop offset="0.42" stopColor={sky.upper} />
          <stop offset="0.76" stopColor={sky.lower} />
          <stop offset="1" stopColor={sky.horizon} />
        </linearGradient>
        <linearGradient id={id('water')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky.waterTop} />
          <stop offset="1" stopColor={sky.waterBottom} />
        </linearGradient>
        <radialGradient id={id('glow')}>
          <stop offset="0" stopColor={sky.glow} stopOpacity={set ? 0.75 : 0.95} />
          <stop offset="1" stopColor={sky.glow} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('shade')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.45" />
        </linearGradient>
        <clipPath id={id('above')}>
          <rect width={W} height={HORIZON} />
        </clipPath>
      </defs>

      <rect width={W} height={HORIZON} fill={`url(#${id('sky')})`} />

      {sky.stars > 0.02 && (
        <g fill="#ffffff">
          {detail.stars.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.r} opacity={s.o * sky.stars} />
          ))}
        </g>
      )}

      <g clipPath={`url(#${id('above')})`}>
        <ellipse cx={detail.sunX} cy={glowY} rx={set ? 120 : 62} ry={set ? 46 : 62} fill={`url(#${id('glow')})`} />
        {!set && <circle cx={detail.sunX} cy={sunY} r={14} fill={sky.sun} />}
        {detail.clouds.map((c, i) => (
          <ellipse key={i} cx={c.x} cy={c.y} rx={c.w / 2} ry={c.h} fill={sky.lower} opacity={0.32} />
        ))}
      </g>

      <rect y={HORIZON} width={W} height={H - HORIZON} fill={`url(#${id('water')})`} />
      {reflect > 0 && (
        <g fill={sky.glow}>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={detail.sunX - (22 - i * 5)} y={HORIZON + 4 + i * 9} width={44 - i * 10} height={2} opacity={(0.8 - i * 0.18) * reflect} />
          ))}
        </g>
      )}

      {showText && (
        <>
          <rect width={W} height={H} fill={`url(#${id('shade')})`} />
          <text x="14" y="22" className="postcard__brand">
            FLOWSTATE
          </text>
          <text x="14" y="226" className="postcard__minutes">
            {formatMinutes(minutes)}
          </text>
          <text x="14" y="245" className="postcard__caption">
            {habitLabel} · {date}
          </text>
        </>
      )}
    </svg>
  )
}

export default function Postcard({ minutes, habitLabel, startedAt, dayFocus, goal, reveal }: Props) {
  const [flipped, setFlipped] = useState(false)
  const sky = skyFor(minutes)
  const when = new Date(startedAt)
  const dateLabel = when.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
  const timeLabel = when.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

  return (
    <button
      type="button"
      className={`postcard${flipped ? ' is-flipped' : ''}${reveal ? ' is-reveal' : ''}`}
      onClick={() => setFlipped((f) => !f)}
      aria-pressed={flipped}
      aria-label={flipped ? 'Show the front of the postcard' : 'Flip the postcard over'}
    >
      <span className="postcard__inner">
        <span className="postcard__face postcard__front">
          <PostcardArt minutes={minutes} habitLabel={habitLabel} startedAt={startedAt} />
        </span>
        <span className="postcard__face postcard__back" aria-hidden={!flipped}>
          <span className="postcard__stamp">
            <PostcardArt minutes={minutes} habitLabel={habitLabel} startedAt={startedAt} showText={false} />
          </span>
          <span className="postcard__when">
            {dateLabel}
            <br />
            {timeLabel}
          </span>
          <span className="postcard__what">
            {formatMinutes(minutes)} of {habitLabel}
          </span>
          <span className="postcard__rows">
            <span className="postcard__row">
              <span>Sky reached</span>
              <span>{sky.name}</span>
            </span>
            {dayFocus != null && goal != null && (
              <span className="postcard__row">
                <span>Day’s focus</span>
                <span>
                  {formatMinutes(dayFocus)} of {formatMinutes(goal)}
                </span>
              </span>
            )}
          </span>
        </span>
      </span>
    </button>
  )
}
