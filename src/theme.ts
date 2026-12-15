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
 * Focus ring colours, one per timed habit, in the order habits are listed. Soft neutrals
 * pulled from the sunset and night sky so the ring sits quietly on the background: clay,
 * haze blue, dusty rose, sand, slate and taupe. General focus is ivory; anything past the
 * sixth habit is grouped as "Other" in a dim grey.
 */
export const focusColors = {
  series: ['#d49a74', '#8fa8c4', '#c4929b', '#dcc7a1', '#6f85a3', '#a8978a'],
  general: '#f2ead8',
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

export const fonts = {
  regular: 'Satoshi-Regular',
  medium: 'Satoshi-Medium',
  bold: 'Satoshi-Bold',
  black: 'Satoshi-Black',
  script: 'LuxuriousScript-Regular',
} as const

export const GUTTER = 24
export const TAB_BAR_HEIGHT = 64
