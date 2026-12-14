import { GENERAL_FOCUS, type Session } from './focus'
import { seeded } from './sky'
import { dateKey, shiftDays, type DayLog, type Log } from './tracker'

/**
 * Dev-only helper (?demo): seeds a realistic year of consistent focus logs and sunset
 * postcards into localStorage so you can preview Progress, Focus, and Today with rich data.
 */
export function seedDemoYear(): void {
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

    // 1 to 2 focus sessions on active days, spanning Afternoon → Nightfall
    const count = rand() < 0.32 ? 2 : 1
    const daySessions: Session[] = []

    for (let i = 0; i < count; i++) {
      // Bias slightly toward 25–75 min, with occasional deep Dusk / Nightfall sessions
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

    // Wake-up habit logged most active days
    if (rand() < 0.78) {
      const wakeMins = 6 * 60 + 30 + Math.floor(rand() * 4) * 15
      entry['wake-early'] = { time: wakeMins, done: wakeMins <= 7 * 60 }
    }

    log[day] = entry
    // Keep postcards for all recent days (last 45 days) and ~45% of earlier days so the strip stays snappy
    if (offset >= -45 || rand() < 0.45) {
      sessions[day] = daySessions
    }
  }

  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith('flowstate.'))
      .forEach((key) => localStorage.removeItem(key))

    localStorage.setItem('flowstate.introSeen', '1')
    localStorage.setItem('flowstate.name', 'Ruhaan')
    localStorage.setItem(
      'flowstate.answers',
      JSON.stringify({
        habits: ['wake-early', 'read', 'meditate', 'exercise'],
        focusTime: ['1h'],
      }),
    )
    localStorage.setItem('flowstate.log', JSON.stringify(log))
    localStorage.setItem('flowstate.focusSessions', JSON.stringify(sessions))
  } catch {
    /* storage unavailable */
  }
}
