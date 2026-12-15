import type { ImageSourcePropType } from 'react-native'

export type IntroSection = {
  id: string
  /** Heading broken into the lines it should reveal as. */
  lines: string[]
  /** Where the heading sits on the screen */
  placement: 'upper' | 'lower' | 'lamp'
  photo: {
    /** Local require() asset or an images.unsplash.com photo id */
    src: string | number
    unsplash?: boolean
    alt: string
    /** Brightness multiplier so all three land at the same exposure after grading */
    exposure: number
    /** Where the photo came from */
    source: string
  }
}

export const habitsCityImage = require('../../assets/images/habits-city.jpg') as number
export const enterSunsetImage = require('../../assets/images/enter-sunset.jpg') as number

export const introSections: IntroSection[] = [
  {
    id: 'habits',
    lines: ['Build', 'better', 'habits.'],
    placement: 'upper',
    photo: {
      src: habitsCityImage,
      alt: 'A city at night seen from high above, the shoreline traced in lights beneath a dark, clouded sky.',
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
      exposure: 1.05,
      source: 'https://unsplash.com/photos/4lL7Dw9qD_k',
    },
  },
]

export function photoSource(photo: IntroSection['photo'], width = 1200): ImageSourcePropType {
  if (photo.unsplash && typeof photo.src === 'string') {
    return { uri: `https://images.unsplash.com/${photo.src}?auto=format&fit=crop&q=80&w=${width}` }
  }
  return photo.src as ImageSourcePropType
}
