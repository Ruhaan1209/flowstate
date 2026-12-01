import { useMemo, type CSSProperties } from 'react'
import './Starfield.css'

type Star = { x: number; y: number; size: number; opacity: number; tint: string; twinkle: number; delay: number }

/** Small deterministic random generator, so the sky is the same every visit. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeSky(count: number, nearWord: number): Star[] {
  const rand = mulberry32(1209)
  const stars: Star[] = []
  while (stars.length < count + nearWord) {
    const x = rand() * 100
    // most are denser toward the top of the sky, thinning out toward the horizon glow;
    // a few gather in the band just around the name
    const y = stars.length < count ? Math.pow(rand(), 1.6) * 68 : 31 + rand() * 25
    // keep the word itself clear — stars sit around it, never on it
    if (y > 38 && y < 50 && x > 6 && x < 94) continue
    const r = rand()
    const size = r < 0.72 ? 1 : r < 0.95 ? 1.5 : 2
    const fade = 1 - Math.max(0, (y - 40) / 30) // dimmer as they near the glow
    const tintRoll = rand()
    stars.push({
      x,
      y,
      size,
      opacity: (0.18 + rand() * 0.42) * fade,
      tint: tintRoll < 0.78 ? '#eef5fc' : tintRoll < 0.94 ? '#cfe0ff' : '#ffe8d4',
      twinkle: rand() < 0.35 ? 3.5 + rand() * 4 : 0,
      delay: rand() * 6,
    })
  }
  return stars
}

/** Faint stars for the opening sky. Purely decorative. */
export function Starfield({ count = 58, nearWord = 14 }: { count?: number; nearWord?: number }) {
  const stars = useMemo(() => makeSky(count, nearWord), [count, nearWord])
  return (
    <div className="starfield" aria-hidden="true">
      {stars.map((s, i) => (
        <span
          key={i}
          className={`star${s.twinkle ? ' star--twinkle' : ''}${s.size >= 2 ? ' star--bright' : ''}`}
          style={
            {
              left: `${s.x}%`,
              top: `${s.y}%`,
              width: `${s.size}px`,
              height: `${s.size}px`,
              background: s.tint,
              '--o': s.opacity.toFixed(3),
              '--tw': `${s.twinkle}s`,
              '--td': `${s.delay.toFixed(2)}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}
