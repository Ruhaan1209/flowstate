export type IntroSection = {
  id: string
  /** Heading broken into the lines it should reveal as. */
  lines: string[]
  /** Where the heading sits on the screen */
  placement: 'upper' | 'lower' | 'lamp'
  photo: {
    /** Local path (in /public) or an images.unsplash.com photo id */
    src: string
    unsplash?: boolean
    alt: string
    /** object-position for the phone-shaped crop */
    position: string
    /** Brightness multiplier so all three land at the same exposure after grading */
    exposure: number
    /** Where the photo came from */
    source: string
  }
}

export const introSections: IntroSection[] = [
  {
    id: 'habits',
    lines: ['Build', 'better', 'habits.'],
    placement: 'upper',
    photo: {
      src: '/images/habits-city.jpg',
      alt: 'A city at night seen from high above, the shoreline traced in lights beneath a dark, clouded sky.',
      position: '50% 50%',
      exposure: 1.15,
      source: 'Supplied by the Flowstate team (Pinterest find)',
    },
  },
  {
    id: 'work',
    lines: ['Do', 'meaningful', 'work.'],
    placement: 'lamp',
    photo: {
      src: 'photo-1708931311324-9a8b2663918d',
      unsplash: true,
      alt: 'A brass banker’s lamp glowing on a wooden desk in a dark room.',
      position: '62% 50%',
      exposure: 1,
      source: 'https://unsplash.com/photos/KXPIvbxmDes',
    },
  },
  {
    id: 'potential',
    lines: ['Reach', 'your', 'potential.'],
    placement: 'lower',
    photo: {
      src: 'photo-1759222196651-cac4bb9da047',
      unsplash: true,
      alt: 'A dark monolithic skyscraper seen from below, a single strip of light running up it into the night sky.',
      position: '50% 50%',
      exposure: 1.05,
      source: 'https://unsplash.com/photos/4lL7Dw9qD_k',
    },
  },
]

const WIDTHS = [600, 900, 1200, 1600]

export function photoSrc(photo: IntroSection['photo'], width = 1200) {
  return photo.unsplash
    ? `https://images.unsplash.com/${photo.src}?auto=format&fit=crop&q=80&w=${width}`
    : photo.src
}

export function photoSrcSet(photo: IntroSection['photo']) {
  if (!photo.unsplash) return undefined
  return WIDTHS.map((w) => `${photoSrc(photo, w)} ${w}w`).join(', ')
}
