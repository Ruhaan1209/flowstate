import { getItem, setItem } from './storage'

const NAME_KEY = 'flowstate.name'

/** The name the person gave during onboarding, or '' if they haven't yet. */
export function getName(): string {
  return getItem(NAME_KEY) ?? ''
}

export function saveName(name: string): void {
  setItem(NAME_KEY, name.trim())
}

/** Just the first word, so "Ruhaan Arora" is greeted as "Ruhaan". */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? ''
}

const ANSWERS_KEY = 'flowstate.answers'

/** Onboarding answers: question id -> the chosen option ids (one id for single-choice questions). */
export type Answers = Record<string, string[]>

export function getAnswers(): Answers {
  try {
    const parsed = JSON.parse(getItem(ANSWERS_KEY) ?? '{}')
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

export function saveAnswers(answers: Answers): void {
  setItem(ANSWERS_KEY, JSON.stringify(answers))
}
