import { GENERAL_FOCUS, type Session } from './focus'
import { seeded } from './sky'
import { resetAllStorage, setItem } from './storage'
import { dateKey, shiftDays, type DayLog, type Log } from './tracker'

/**
 * Dev helper (?demo): seeds a realistic year of consistent focus logs and sunset
 * postcards so you can preview Progress, Focus, and Today with rich data.
 */
export async function seedDemoYear(): Promise<void> {
  const rand = seeded(20261214)
  const today = dateKey()
  const timedHabits = ['read', 'meditate', 'exercise', GENERAL_FOCUS]
  const sessionLengths = [15, 25, 30, 45, 50, 60, 75, 90, 110, 150]

  const log: Log = {}
  const sessions: Record<string, Session[]> = {}

  for (let offset = -364; offset <= 0; offset++) {
    const day = shiftDays(today, offset)
    const [y, m, d] = day.split('-').map(Number)
    const dow = new Date(y, m - 1, d).getDay()

    // Keep an active 18-day streak up through today; otherwise ~82% consistency with occasional rest days
    const inRecentStreak = offset >= -17
    const activeChance = dow === 0 || dow === 6 ? 0.74 : 0.87
    if (!inRecentStreak && rand() > activeChance) continue

    const entry: DayLog = {}
    const count = rand() < 0.32 ? 2 : 1
    const daySessions: Session[] = []

    for (let i = 0; i < count; i++) {
      const roll = rand()
      const idx =
        roll < 0.14
          ? 0
          : roll < 0.34
            ? 1 + Math.floor(rand() * 2)
            : roll < 0.68
              ? 3 + Math.floor(rand() * 3)
              : roll < 0.9
                ? 6 + Math.floor(rand() * 2)
                : 8 + Math.floor(rand() * 2)
      const minutes = sessionLengths[idx]
      const habitId = timedHabits[Math.floor(rand() * timedHabits.length)]
      const hour = i === 0 ? 8 + Math.floor(rand() * 5) : 16 + Math.floor(rand() * 5)
      const minute = Math.floor(rand() * 60)
      const startedAt = new Date(y, m - 1, d, hour, minute, 0, 0).getTime()

      daySessions.push({ habitId, minutes, startedAt })
      const prev = entry[habitId]
      entry[habitId] = { minutes: (prev?.minutes ?? 0) + minutes, done: true }
    }

    if (rand() < 0.78) {
      const wakeMins = 6 * 60 + 30 + Math.floor(rand() * 4) * 15
      entry['wake-early'] = { time: wakeMins, done: wakeMins <= 7 * 60 }
    }

    log[day] = entry
    if (offset >= -45 || rand() < 0.45) {
      sessions[day] = daySessions
    }
  }

  await seedProfile()
  setItem('flowstate.log', JSON.stringify(log))
  setItem('flowstate.focusSessions', JSON.stringify(sessions))
}

/** The same onboarded profile and habits as the demo, with no history at all. */
async function seedProfile(): Promise<void> {
  await resetAllStorage()
  setItem('flowstate.introSeen', '1')
  setItem('flowstate.name', 'Ruhaan')
  setItem(
    'flowstate.answers',
    JSON.stringify({
      habits: ['wake-early', 'read', 'meditate', 'exercise'],
      focusTime: ['1h'],
    }),
  )
}

/**
 * Dev helper (?fresh): a user who has just finished onboarding: name, habits and focus goal
 * are set, but nothing has been logged yet: no streaks, focus sessions or postcards.
 */
export async function seedFreshAccount(): Promise<void> {
  await seedProfile()
}
