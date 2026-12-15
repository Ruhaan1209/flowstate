/**
 * Sunset postcards: the sky a focus session earns.
 *
 * The longer you focus, the deeper the sunset goes: afternoon light, then golden hour,
 * sunset, dusk and finally night with stars. The colours are blended continuously between
 * a few keyframes, so a 30-minute session sits between golden hour and dusk rather than
 * snapping to one look. Small details (where the sun sits, the clouds, the stars) come
 * from the session's start time, so no two postcards are quite the same.
 */

type Rgb = [number, number, number]

type Keyframe = {
  minutes: number
  top: string
  upper: string
  lower: string
  horizon: string
  waterTop: string
  waterBottom: string
  sun: string
  glow: string
  /** Sun height as a share of the sky: below 1 it's above the horizon, past 1 it has set */
  sunY: number
  stars: number
}

const KEYFRAMES: Keyframe[] = [
  { minutes: 0, top: '#6f9fd0', upper: '#93b4d6', lower: '#c9cdd0', horizon: '#f1d3a3', waterTop: '#8fa9c0', waterBottom: '#4d6a86', sun: '#fff8e6', glow: '#fff1cf', sunY: 0.48, stars: 0 },
  { minutes: 25, top: '#557fb3', upper: '#8fa0bd', lower: '#d9b69a', horizon: '#f6c487', waterTop: '#a48a7c', waterBottom: '#42506c', sun: '#ffefc8', glow: '#ffd59a', sunY: 0.78, stars: 0 },
  { minutes: 45, top: '#3c5a86', upper: '#9a8aa4', lower: '#e8a275', horizon: '#f6b56a', waterTop: '#b4785e', waterBottom: '#3a3550', sun: '#ffe2b0', glow: '#ffb070', sunY: 0.95, stars: 0 },
  { minutes: 75, top: '#1d2846', upper: '#4a3f68', lower: '#a9587a', horizon: '#e07a4a', waterTop: '#6e3e4e', waterBottom: '#1a1a30', sun: '#ffc08a', glow: '#ff8a4c', sunY: 1.06, stars: 0.35 },
  { minutes: 105, top: '#0d1628', upper: '#2a2f55', lower: '#7a4a6a', horizon: '#d0704a', waterTop: '#5a3446', waterBottom: '#0e1424', sun: '#ff9a62', glow: '#ff7a40', sunY: 1.15, stars: 0.8 },
  { minutes: 150, top: '#050912', upper: '#0d1428', lower: '#241f3e', horizon: '#4a2c44', waterTop: '#1e1626', waterBottom: '#060a12', sun: '#803a40', glow: '#5a2a3a', sunY: 1.4, stars: 1 },
]

/** Past this, the sky is fully night */
export const DEEPEST_MINUTES = KEYFRAMES[KEYFRAMES.length - 1].minutes

export type Sky = Omit<Keyframe, 'minutes'> & {
  /** 0 (afternoon) to 1 (night) */
  depth: number
  name: string
}

const hexToRgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const rgbToHex = ([r, g, b]: Rgb) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`

const mix = (a: string, b: string, t: number) => {
  const x = hexToRgb(a)
  const y = hexToRgb(b)
  return rgbToHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t])
}

/** Eased so the blend between two keyframes has no visible kink */
const ease = (t: number) => t * t * (3 - 2 * t)

/** What the sky is called at a given length */
export function skyName(minutes: number): string {
  if (minutes < 20) return 'Afternoon'
  if (minutes < 35) return 'Late afternoon'
  if (minutes < 60) return 'Golden hour'
  if (minutes < 90) return 'Sunset'
  if (minutes < 135) return 'Dusk'
  return 'Nightfall'
}

/** The sky for a session of this many minutes */
export function skyFor(minutes: number): Sky {
  const m = Math.max(0, Math.min(DEEPEST_MINUTES, minutes))
  let i = 0
  while (i < KEYFRAMES.length - 2 && m > KEYFRAMES[i + 1].minutes) i++
  const a = KEYFRAMES[i]
  const b = KEYFRAMES[i + 1]
  const t = ease((m - a.minutes) / (b.minutes - a.minutes))
  return {
    top: mix(a.top, b.top, t),
    upper: mix(a.upper, b.upper, t),
    lower: mix(a.lower, b.lower, t),
    horizon: mix(a.horizon, b.horizon, t),
    waterTop: mix(a.waterTop, b.waterTop, t),
    waterBottom: mix(a.waterBottom, b.waterBottom, t),
    sun: mix(a.sun, b.sun, t),
    glow: mix(a.glow, b.glow, t),
    sunY: a.sunY + (b.sunY - a.sunY) * t,
    stars: a.stars + (b.stars - a.stars) * t,
    depth: m / DEEPEST_MINUTES,
    name: skyName(minutes),
  }
}

/** Gradient stops (sky over water) for React Native LinearGradient swatches */
export function skyGradientColors(minutes: number): {
  colors: [string, string, string, string, string, string]
  locations: [number, number, number, number, number, number]
} {
  const s = skyFor(minutes)
  return {
    colors: [s.top, s.upper, s.lower, s.horizon, s.waterTop, s.waterBottom],
    locations: [0, 0.3, 0.52, 0.69, 0.7, 1],
  }
}

/** A small repeatable random number generator, so a postcard looks the same every time it's shown */
export function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
