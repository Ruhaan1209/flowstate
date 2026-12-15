import Svg, { Circle, Path } from 'react-native-svg'

/**
 * Small pie chart used for the collapsed focus cards. Each slice is a wedge sized by its
 * minutes out of `whole`; whatever is left of `whole` stays as a faint, unfilled disc,
 * so on the Today page you can still see how far you are from the goal.
 */
export type PieSlice = { id: string; minutes: number; color: string }

const SIZE = 80
const CX = SIZE / 2
const R = 36
const TRACK = 'rgba(238, 245, 252, 0.1)'
const SEPARATOR = 'rgba(7, 10, 18, 0.9)'

function point(angle: number): [number, number] {
  // Angles are in turns, starting at 12 o'clock and running clockwise.
  const rad = angle * 2 * Math.PI - Math.PI / 2
  return [CX + R * Math.cos(rad), CX + R * Math.sin(rad)]
}

function wedge(from: number, to: number): string {
  const [x1, y1] = point(from)
  const [x2, y2] = point(to)
  const large = to - from > 0.5 ? 1 : 0
  return `M ${CX} ${CX} L ${x1} ${y1} A ${R} ${R} 0 ${large} 1 ${x2} ${y2} Z`
}

export default function FocusPie({
  slices,
  whole,
  size,
}: {
  slices: PieSlice[]
  whole: number
  size: number
}) {
  const total = Math.max(whole, 1)
  const filled = slices.filter((s) => s.minutes > 0)

  let start = 0
  const wedges = filled.map((slice) => {
    const share = Math.min(slice.minutes / total, 1 - start)
    const w = { ...slice, from: start, to: start + share }
    start += share
    return w
  })

  const fullCircle = wedges.length === 1 && wedges[0].to - wedges[0].from >= 0.9999
  const separators = wedges.length > 1 || (wedges.length === 1 && !fullCircle)

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${SIZE} ${SIZE}`}>
      <Circle cx={CX} cy={CX} r={R} fill={TRACK} />
      {fullCircle ? (
        <Circle cx={CX} cy={CX} r={R} fill={wedges[0].color} />
      ) : (
        wedges.map((w) => (
          <Path
            key={w.id}
            d={wedge(w.from, w.to)}
            fill={w.color}
            stroke={separators ? SEPARATOR : 'none'}
            strokeWidth={1.4}
            strokeLinejoin="round"
          />
        ))
      )}
    </Svg>
  )
}
