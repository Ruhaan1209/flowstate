import { useEffect, useState } from 'react'
import { AccessibilityInfo, Easing, Platform } from 'react-native'

/**
 * Flowstate motion tokens. Everything moves like the light at dusk: unhurried, soft at the
 * ends, never bouncy enough to feel playful.
 */
export const duration = {
  fast: 140,
  base: 240,
  slow: 420,
  entrance: 520,
} as const

export const easing = {
  /** Decelerates into place. Use for things arriving on screen. */
  out: Easing.bezier(0.22, 1, 0.36, 1),
  /** Accelerates away. Use for things leaving the screen. */
  in: Easing.bezier(0.55, 0, 1, 0.45),
  inOut: Easing.bezier(0.65, 0, 0.35, 1),
} as const

export const spring = {
  /** Press feedback: quick to sink, quick to settle. */
  press: { stiffness: 520, damping: 32, mass: 0.6 },
  /** A small, satisfied pop, for checkmarks and toggles. */
  pop: { stiffness: 380, damping: 14, mass: 0.7 },
  /** Sheets and larger surfaces settling into place. */
  sheet: { stiffness: 260, damping: 30, mass: 1 },
} as const

/** The native driver isn't available on web; Animated falls back to JS there anyway. */
export const nativeDriver = Platform.OS !== 'web'

/** Tracks the OS "Reduce motion" setting so animations can collapse to simple fades. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    let alive = true
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => alive && setReduced(value))
      .catch(() => {})
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced)
    return () => {
      alive = false
      sub?.remove?.()
    }
  }, [])

  return reduced
}
