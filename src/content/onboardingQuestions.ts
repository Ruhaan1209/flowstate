import { introSections, type IntroSection } from './introSections'

export type OnboardingQuestion = {
  id: string
  /** Small line above the heading */
  eyebrow: string
  /** Heading broken into the lines it should reveal as (keep each line short so it fits the width) */
  lines: string[]
  /** true: pick any number (shown as chips); false: pick one (shown as a list) */
  multi: boolean
  options: { id: string; label: string }[]
  /** Background photo; without one the screen uses the night sky with stars */
  photo?: IntroSection['photo']
}

const photo = (id: string) => introSections.find((s) => s.id === id)?.photo

/** Asked in this order, after the name. Answers are saved by question id and option id. */
export const onboardingQuestions: OnboardingQuestion[] = [
  {
    id: 'habits',
    eyebrow: 'Choose as many as you like',
    lines: ['Pick your', 'habits.'],
    multi: true,
    photo: photo('potential'),
    options: [
      { id: 'wake-early', label: 'Wake up early' },
      { id: 'exercise', label: 'Exercise' },
      { id: 'read', label: 'Read' },
      { id: 'meditate', label: 'Meditate' },
      { id: 'water', label: 'Drink water' },
      { id: 'journal', label: 'Journal' },
      { id: 'no-phone-morning', label: 'No phone in the morning' },
    ],
  },
  {
    id: 'focusTime',
    eyebrow: 'Your daily goal',
    lines: ['Focus time', 'each day?'],
    multi: false,
    photo: photo('work'),
    options: [
      { id: '30m', label: '30 minutes' },
      { id: '1h', label: '1 hour' },
      { id: '2h', label: '2 hours' },
      { id: '4h', label: '4+ hours' },
    ],
  },
  {
    id: 'obstacle',
    eyebrow: 'Be honest',
    lines: ['What gets in', 'your way most?'],
    multi: false,
    photo: {
      src: 'photo-1773080830289-042befa83567',
      unsplash: true,
      alt: 'Two dark towers seen from below, a narrow slice of twilight sky between them fading from blue to ember.',
      position: '50% 50%',
      exposure: 1,
      source: 'https://unsplash.com/photos/oAGWOVLiGwI (Ishaan Sen)',
    },
    options: [
      { id: 'phone', label: 'My phone and social media' },
      { id: 'motivation', label: 'Losing motivation' },
      { id: 'overload', label: 'Too many things at once' },
      { id: 'starting', label: 'Not knowing where to start' },
      { id: 'burnout', label: 'Burnout' },
    ],
  },
]
