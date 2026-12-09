import { useCallback, useEffect, useState } from 'react'
import { dateKey, getLog, getSettings, saveLog, saveSettings, type HabitEntry, type Settings } from './tracker'

/** The habit log and settings as React state, saved on every change. Rolls over to a new day by itself. */
export function useTracker() {
  const [log, setLog] = useState(getLog)
  const [settings, setSettingsState] = useState(getSettings)
  const [today, setToday] = useState(() => dateKey())

  // Catch midnight, and coming back to the app on a later day
  useEffect(() => {
    const check = () => setToday(dateKey())
    const timer = window.setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])

  /** Log (or with null, clear) a habit for today */
  const setEntry = useCallback(
    (habitId: string, entry: HabitEntry | null) => {
      setLog((prev) => {
        const day = { ...(prev[today] ?? {}) }
        if (entry) day[habitId] = entry
        else delete day[habitId]
        const next = { ...prev, [today]: day }
        saveLog(next)
        return next
      })
    },
    [today],
  )

  const setSettings = useCallback((next: Settings) => {
    setSettingsState(next)
    saveSettings(next)
  }, [])

  return { log, today, settings, setEntry, setSettings }
}
