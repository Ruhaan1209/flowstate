/**
 * How each habit is logged on the Today screen.
 *
 * - timed: how long you spent (a slider). These minutes add up toward the daily focus goal.
 * - count: how many times (a stepper), done once you reach the target.
 * - wake:  what time you got up, done if it's at or before your target time.
 * - check: did it or didn't (one tap).
 *
 * The library is every built-in habit. Onboarding offers seven of them (same ids);
 * the rest can be added from the + on Today, alongside habits people create themselves.
 */
export type HabitKind = 'timed' | 'count' | 'wake' | 'check'

/** Library sections, in the order they're shown */
export const HABIT_GROUPS = ['Mind', 'Body', 'Routine'] as const
export type HabitGroup = (typeof HABIT_GROUPS)[number]

export type Habit = {
  id: string
  label: string
  kind: HabitKind
  /** Library section; habits people create themselves have none */
  group?: HabitGroup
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
    group: 'Routine',
    label: 'Wake up early',
    kind: 'wake',
    prompt: 'What time did you get up?',
    hint: 'Log your wake-up time',
  },
  exercise: {
    id: 'exercise',
    group: 'Body',
    label: 'Exercise',
    kind: 'timed',
    prompt: 'How long did you exercise?',
    hint: 'Log your time',
  },
  read: {
    id: 'read',
    group: 'Mind',
    label: 'Read',
    kind: 'timed',
    prompt: 'How long did you read?',
    hint: 'Log your time',
  },
  meditate: {
    id: 'meditate',
    group: 'Mind',
    label: 'Meditate',
    kind: 'timed',
    prompt: 'How long did you meditate?',
    hint: 'Log your time',
  },
  water: {
    id: 'water',
    group: 'Body',
    label: 'Drink water',
    kind: 'count',
    prompt: 'How many glasses today?',
    hint: 'Log your glasses',
    target: 8,
    unit: 'glasses',
  },
  journal: {
    id: 'journal',
    group: 'Mind',
    label: 'Journal',
    kind: 'timed',
    prompt: 'How long did you journal?',
    hint: 'Log your time',
  },
  'no-phone-morning': {
    id: 'no-phone-morning',
    group: 'Routine',
    label: 'No phone in the morning',
    kind: 'check',
    prompt: 'First hour phone-free?',
    hint: 'Your first hour, phone-free',
  },
  study: {
    id: 'study',
    group: 'Mind',
    label: 'Study',
    kind: 'timed',
    prompt: 'How long did you study?',
    hint: 'Log your time',
  },
  instrument: {
    id: 'instrument',
    group: 'Mind',
    label: 'Practice an instrument',
    kind: 'timed',
    prompt: 'How long did you practice?',
    hint: 'Log your time',
  },
  gratitude: {
    id: 'gratitude',
    group: 'Mind',
    label: 'Gratitude',
    kind: 'check',
    prompt: 'Three things you’re grateful for?',
    hint: 'Note three good things',
  },
  stretch: {
    id: 'stretch',
    group: 'Body',
    label: 'Stretch',
    kind: 'timed',
    prompt: 'How long did you stretch?',
    hint: 'Log your time',
  },
  walk: {
    id: 'walk',
    group: 'Body',
    label: 'Go for a walk',
    kind: 'timed',
    prompt: 'How long did you walk?',
    hint: 'Log your time',
  },
  vitamins: {
    id: 'vitamins',
    group: 'Body',
    label: 'Take vitamins',
    kind: 'check',
    prompt: 'Took your vitamins?',
    hint: 'Once a day',
  },
  'sleep-on-time': {
    id: 'sleep-on-time',
    group: 'Routine',
    label: 'Sleep on time',
    kind: 'check',
    prompt: 'In bed on time?',
    hint: 'Tick it once you’re in bed',
  },
  'no-social': {
    id: 'no-social',
    group: 'Routine',
    label: 'No social media',
    kind: 'check',
    prompt: 'A day without social media?',
    hint: 'Tick it at the end of the day',
  },
}

/** Daily focus goal, in minutes, from the onboarding answer */
const FOCUS_GOALS: Record<string, number> = { '30m': 30, '1h': 60, '2h': 120, '4h': 240 }

export function focusGoalMinutes(answer: string | undefined): number {
  return FOCUS_GOALS[answer ?? ''] ?? 60
}
