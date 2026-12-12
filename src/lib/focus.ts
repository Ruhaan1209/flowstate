import { createStore } from './store'
import { dateKey } from './tracker'
import { logStore } from './useTracker'

/**
 * Focus sessions: a timer on one timed habit (or "General focus"). The minutes go into
 * that habit's entry for the day, so they fill the daily focus ring and count toward
 * streaks just like time logged with the slider; the two add up.
 *
 * The running timer is stored as timestamps rather than a ticking count, so switching
 * tabs, reloading or locking the phone never loses time: the elapsed time is worked out
 * from the clock whenever it's needed.
 */

/** Focus time that isn't tied to a habit. Kept in the day's log under this id. */
export const GENERAL_FOCUS = 'general-focus'

/** A "No limit" session stops itself here, so a forgotten timer can't log a whole day */
export const NO_LIMIT_CAP = 180
/** Sessions shorter than this aren't counted */
export const MIN_SESSION = 1

export type ActiveSession = {
  habitId: string
  /** Planned length in minutes; null counts up with no limit */
  planned: number | null
  startedAt: number
  /** When it was paused, if it's paused now */
  pausedAt: number | null
  /** Total time spent paused so far, in ms */
  pausedMs: number
}

export type Session = {
  habitId: string
  minutes: number
  startedAt: number
}

const ACTIVE_KEY = 'flowstate.focusActive'
const SESSIONS_KEY = 'flowstate.focusSessions'

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown) {
  try {
    if (value == null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage unavailable (private mode): the session lasts for this visit only */
  }
}

export const activeStore = createStore<ActiveSession | null>(
  () => read<ActiveSession | null>(ACTIVE_KEY, null),
  (v) => write(ACTIVE_KEY, v),
)

/** Finished sessions by day (YYYY-MM-DD) */
export const sessionsStore = createStore<Record<string, Session[]>>(
  () => read<Record<string, Session[]>>(SESSIONS_KEY, {}),
  (v) => write(SESSIONS_KEY, v),
)

export function elapsedMs(s: ActiveSession, now = Date.now()): number {
  return Math.max(0, (s.pausedAt ?? now) - s.startedAt - s.pausedMs)
}

/** The point at which the session ends by itself, in minutes */
export function limitOf(s: ActiveSession): number {
  return s.planned ?? NO_LIMIT_CAP
}

export function start(habitId: string, planned: number | null) {
  activeStore.set({ habitId, planned, startedAt: Date.now(), pausedAt: null, pausedMs: 0 })
}

export function pause() {
  activeStore.set((s) => (s && !s.pausedAt ? { ...s, pausedAt: Date.now() } : s))
}

export function resume() {
  activeStore.set((s) => (s?.pausedAt ? { ...s, pausedMs: s.pausedMs + (Date.now() - s.pausedAt), pausedAt: null } : s))
}

/**
 * End the running session and log it. Returns what was logged, or null if it was too
 * short to count. Time past the planned length isn't counted.
 */
export function finish(now = Date.now()): Session | null {
  const s = activeStore.get()
  if (!s) return null
  activeStore.set(null)

  const minutes = Math.min(limitOf(s), Math.floor(elapsedMs(s, now) / 60_000))
  if (minutes < MIN_SESSION) return null

  const day = dateKey(new Date(s.startedAt))
  const session: Session = { habitId: s.habitId, minutes, startedAt: s.startedAt }

  logStore.set((log) => {
    const entries = { ...(log[day] ?? {}) }
    const prev = entries[s.habitId]
    entries[s.habitId] = { ...prev, minutes: (prev?.minutes ?? 0) + minutes, done: true }
    return { ...log, [day]: entries }
  })
  sessionsStore.set((all) => ({ ...all, [day]: [...(all[day] ?? []), session] }))
  return session
}

/** Mm:ss for the countdown, or h:mm:ss past an hour */
export function formatTimer(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const sec = total % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`
}
