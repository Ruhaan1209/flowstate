import type { Habit, HabitKind } from '../content/habits'

/**
 * Habits people create themselves, kept on this device.
 * They're tracked like built-in ones: by time (adds to daily focus), by count, or with one tap.
 */
const KEY = 'flowstate.customHabits'

export type CustomKind = Extract<HabitKind, 'timed' | 'count' | 'check'>

export function getCustomHabits(): Habit[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((h) => h && typeof h.id === 'string' && typeof h.label === 'string') : []
  } catch {
    return []
  }
}

export function saveCustomHabits(habits: Habit[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(habits))
  } catch {
    /* storage unavailable (private mode): the habit lasts for this visit only */
  }
}

export function makeCustomHabit(name: string, kind: CustomKind, target = 1, unit = 'times'): Habit {
  const label = name.trim()
  const id = `custom-${Date.now().toString(36)}`
  switch (kind) {
    case 'timed':
      return { id, label, kind, prompt: label, hint: 'Log your time' }
    case 'count': {
      const u = unit.trim() || 'times'
      return { id, label, kind, prompt: `How many ${u} today?`, hint: `Log your ${u}`, target, unit: u }
    }
    case 'check':
      return { id, label, kind, prompt: label, hint: 'Tap when done' }
  }
}
