/**
 * Daily habit log and streaks, kept on this device.
 *
 * The log is one entry per day (YYYY-MM-DD, local time) per habit. Whether a habit counted
 * as done is decided when it's logged and stored with it, so changing a target later
 * (like the wake-up time) never rewrites past days or breaks an old streak.
 */
export type HabitEntry = {
  /** timed habits: minutes spent */
  minutes?: number
  /** count habits: how many */
  count?: number
  /** wake habit: minutes after midnight */
  time?: number
  done: boolean
}

export type DayLog = Record<string, HabitEntry>
export type Log = Record<string, DayLog>

export type Settings = {
  /** Wake-up target, in minutes after midnight */
  wakeTarget: number
}

const LOG_KEY = 'flowstate.log'
const SETTINGS_KEY = 'flowstate.settings'

export const DEFAULT_SETTINGS: Settings = { wakeTarget: 7 * 60 }

function readJson<T extends object>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? { ...fallback, ...parsed } : fallback
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage unavailable (private mode) — today's log lasts for this visit only */
  }
}

export const getLog = (): Log => readJson<Log>(LOG_KEY, {})
export const saveLog = (log: Log) => writeJson(LOG_KEY, log)
export const getSettings = (): Settings => readJson(SETTINGS_KEY, DEFAULT_SETTINGS)
export const saveSettings = (settings: Settings) => writeJson(SETTINGS_KEY, settings)

const pad = (n: number) => String(n).padStart(2, '0')

/** Local calendar day as YYYY-MM-DD */
export function dateKey(d = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function shiftDays(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number)
  return dateKey(new Date(y, m - 1, d + days))
}

/** Minutes spent on timed habits in a day — what fills the daily focus goal */
export function focusMinutes(day: DayLog | undefined): number {
  if (!day) return 0
  return Object.values(day).reduce((sum, e) => sum + (e.minutes ?? 0), 0)
}

/**
 * Counts back day by day while `hit(day)` holds. If today isn't hit yet the streak is
 * still alive, so counting starts from yesterday; it only breaks once a whole day is missed.
 */
function streak(log: Log, today: string, hit: (day: DayLog | undefined) => boolean): number {
  let key = hit(log[today]) ? today : shiftDays(today, -1)
  let n = 0
  while (hit(log[key])) {
    n++
    key = shiftDays(key, -1)
  }
  return n
}

export function habitStreak(log: Log, habitId: string, today: string): number {
  return streak(log, today, (day) => !!day?.[habitId]?.done)
}

/** Days in a row the daily focus goal was met */
export function focusStreak(log: Log, goal: number, today: string): number {
  return streak(log, today, (day) => focusMinutes(day) >= goal)
}

/** "45 min", "1 h", "1 h 15 min" */
export function formatMinutes(m: number): string {
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const rest = m % 60
  return rest ? `${h} h ${rest} min` : `${h} h`
}

/** Minutes after midnight as the viewer's clock shows it, e.g. "6:45 AM" */
export function formatClock(minutes: number): string {
  return new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })
}
