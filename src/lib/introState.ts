const KEY = 'flowstate.introSeen'

export function hasSeenIntro(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function markIntroSeen(): void {
  try {
    localStorage.setItem(KEY, '1')
  } catch {
    /* storage unavailable (private mode) — the intro simply shows again */
  }
}
