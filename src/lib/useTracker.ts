import { useCallback, useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { HABITS, focusGoalMinutes, type Habit } from '../content/habits'
import { getCustomHabits, saveCustomHabits } from './customHabits'
import { getAnswers, saveAnswers } from './profile'
import { createStore, useStore } from './store'
import { dateKey, getLog, getSettings, saveLog, saveSettings, type HabitEntry, type Settings } from './tracker'

/* Shared by every page, so a change made on one shows on the others straight away */
export const logStore = createStore(getLog, saveLog)
export const settingsStore = createStore(getSettings, saveSettings)
export const answersStore = createStore(getAnswers, saveAnswers)
export const customHabitsStore = createStore(getCustomHabits, saveCustomHabits)

/** Today's date key, rolling over at midnight and when you come back to the app on a later day */
export function useToday(): string {
  const [today, setToday] = useState(() => dateKey())
  useEffect(() => {
    const check = () => setToday(dateKey())
    const timer = setInterval(check, 60_000)
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') check()
    })
    return () => {
      clearInterval(timer)
      sub.remove()
    }
  }, [])
  return today
}

/** The habit log and settings, saved on every change */
export function useTracker() {
  const log = useStore(logStore)
  const settings = useStore(settingsStore)
  const today = useToday()

  /** Log (or with null, clear) a habit for today */
  const setEntry = useCallback(
    (habitId: string, entry: HabitEntry | null) => {
      logStore.set((prev) => {
        const day = { ...(prev[today] ?? {}) }
        if (entry) day[habitId] = entry
        else delete day[habitId]
        return { ...prev, [today]: day }
      })
    },
    [today],
  )

  const setSettings = useCallback((next: Settings) => settingsStore.set(next), [])

  return { log, today, settings, setEntry, setSettings }
}

/** The person's habits (built-in and their own, in the order they added them) and their daily focus goal */
export function useHabits() {
  const answers = useStore(answersStore)
  const custom = useStore(customHabitsStore)
  const lookup: Record<string, Habit> = { ...HABITS, ...Object.fromEntries(custom.map((h) => [h.id, h])) }
  const habitIds = answers.habits ?? []
  const habits = habitIds.map((id) => lookup[id]).filter(Boolean)
  return {
    answers,
    custom,
    lookup,
    habitIds,
    habits,
    timed: habits.filter((h) => h.kind === 'timed'),
    goal: focusGoalMinutes(answers.focusTime?.[0]),
  }
}
