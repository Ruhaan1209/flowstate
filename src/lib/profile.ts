const NAME_KEY = 'flowstate.name'

/** The name the person gave during onboarding, or '' if they haven't yet. */
export function getName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? ''
  } catch {
    return ''
  }
}

export function saveName(name: string): void {
  try {
    localStorage.setItem(NAME_KEY, name.trim())
  } catch {
    /* storage unavailable (private mode) — the greeting just won't use a name */
  }
}

/** Just the first word, so "Ruhaan Arora" is greeted as "Ruhaan". */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? ''
}

const ANSWERS_KEY = 'flowstate.answers'

/** Onboarding answers: question id → the chosen option ids (one id for single-choice questions). */
export type Answers = Record<string, string[]>

export function getAnswers(): Answers {
  try {
    const parsed = JSON.parse(localStorage.getItem(ANSWERS_KEY) ?? '{}')
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

export function saveAnswers(answers: Answers): void {
  try {
    localStorage.setItem(ANSWERS_KEY, JSON.stringify(answers))
  } catch {
    /* storage unavailable (private mode) — answers last for this visit only */
  }
}
