/**
 * How each habit is logged on the Today screen.
 *
 * - timed: how long you spent (a slider). These minutes add up toward the daily focus goal.
 * - count: how many times (a stepper), done once you reach the target.
 * - wake:  what time you got up, done if it's at or before your target time.
 * - check: did it or didn't (one tap).
 *
 * Ids match the habit options in onboarding.
 */
export type HabitKind = 'timed' | 'count' | 'wake' | 'check'

export type Habit = {
  id: string
  label: string
  kind: HabitKind
  /** The question at the top of the log sheet */
  prompt: string
  /** What the row says before anything is logged */
  hint: string
  /** count habits: how many make the day, and what they're counted in */
  target?: number
  unit?: string
}

export const HABITS: Record<string, Habit> = {
  'wake-early': {
    id: 'wake-early',
    label: 'Wake up early',
    kind: 'wake',
    prompt: 'What time did you get up?',
    hint: 'Log your wake-up time',
  },
  exercise: {
    id: 'exercise',
    label: 'Exercise',
    kind: 'timed',
    prompt: 'How long did you exercise?',
    hint: 'Log your time',
  },
  read: {
    id: 'read',
    label: 'Read',
    kind: 'timed',
    prompt: 'How long did you read?',
    hint: 'Log your time',
  },
  meditate: {
    id: 'meditate',
    label: 'Meditate',
    kind: 'timed',
    prompt: 'How long did you meditate?',
    hint: 'Log your time',
  },
  water: {
    id: 'water',
    label: 'Drink water',
    kind: 'count',
    prompt: 'How many glasses today?',
    hint: 'Log your glasses',
    target: 8,
    unit: 'glasses',
  },
  journal: {
    id: 'journal',
    label: 'Journal',
    kind: 'timed',
    prompt: 'How long did you journal?',
    hint: 'Log your time',
  },
  'no-phone-morning': {
    id: 'no-phone-morning',
    label: 'No phone in the morning',
    kind: 'check',
    prompt: 'First hour phone-free?',
    hint: 'Your first hour, phone-free',
  },
}

/** Daily focus goal, in minutes, from the onboarding answer */
const FOCUS_GOALS: Record<string, number> = { '30m': 30, '1h': 60, '2h': 120, '4h': 240 }

export function focusGoalMinutes(answer: string | undefined): number {
  return FOCUS_GOALS[answer ?? ''] ?? 60
}
