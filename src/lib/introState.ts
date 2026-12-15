import { getItem, setItem } from './storage'

const KEY = 'flowstate.introSeen'

export function hasSeenIntro(): boolean {
  return getItem(KEY) === '1'
}

export function markIntroSeen(): void {
  setItem(KEY, '1')
}
