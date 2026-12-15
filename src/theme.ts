/**
 * Flowstate design tokens — deep navy night with a low sunset ember glow.
 * Every tone sampled from the founder's own sunset photograph.
 */
export const colors = {
  night950: '#070a12',
  night900: '#091426',
  sky800: '#142338',
  sky700: '#273c57',
  sky600: '#475e7e',
  sky500: '#6881a0',
  haze: '#a9bccf',
  peach: '#ffb985',
  ember: '#ff984d',
  horizon: '#fe893a',
  ice: '#eef5fc',
  /** The orange of the sunset glow along the bottom of the app. */
  sunset: '#c4682e',

  text: '#eef5fc',
  textMuted: 'rgba(238, 245, 252, 0.72)',
  textFaint: 'rgba(238, 245, 252, 0.42)',

  line: 'rgba(238, 245, 252, 0.12)',
  lineStrong: 'rgba(238, 245, 252, 0.24)',

  cardBg: 'rgba(7, 10, 18, 0.42)',
  cardBgLight: 'rgba(7, 10, 18, 0.36)',
  glassBg: 'rgba(238, 245, 252, 0.08)',
  sheetTop: '#121b2d',
  sheetBottom: '#0b1220',
} as const

/**
 * Focus ring colours, one per timed habit, in the order habits are listed. Rich, saturated
 * sunset and dusk tones that stand apart from each other on the navy background: ember
 * orange, dusk blue, rose, violet, apricot and wine. General focus is ivory; anything past
 * the sixth habit is grouped as "Other" in a dim grey.
 */
export const focusColors = {
  series: ['#e86a2c', '#4a86d8', '#d6456e', '#8f6ad8', '#f2a65a', '#9c2f4a'],
  general: '#f4ecda',
  other: '#5d6678',
} as const

export const sunsetGradientColors = [
  '#070d18',
  '#09101d',
  '#0b1322',
  '#0e1728',
  '#111b2e',
  '#142034',
  '#18243b',
  '#1d2a43',
  '#22304a',
] as const

/**
 * Cabinet Grotesk sets the headlines (display = page titles and onboarding questions,
 * headline = section and sheet titles). Satoshi sets everything else: subheadings, body,
 * buttons, habit rows and every number, including the Focus timer. Luxurious Script is
 * used only for the word "Flowstate" in the swipe-to-enter button.
 */
export const fonts = {
  display: 'CabinetGrotesk-Extrabold',
  headline: 'CabinetGrotesk-Bold',
  regular: 'Satoshi-Regular',
  medium: 'Satoshi-Medium',
  bold: 'Satoshi-Bold',
  black: 'Satoshi-Black',
  script: 'LuxuriousScript-Regular',
} as const

export const GUTTER = 24
export const TAB_BAR_HEIGHT = 64
