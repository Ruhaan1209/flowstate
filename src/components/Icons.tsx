import Svg, { Circle, G, Path, Rect } from 'react-native-svg'

type IconProps = {
  size?: number
  color?: string
}

export function SunHorizonIcon({ size = 22, color = '#eef5fc' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M3 17h18M6.5 17a5.5 5.5 0 0 1 11 0M12 6.5V4.5M5.6 9.1 4.2 7.7M18.4 9.1l1.4-1.4M7 20.5h10"
        fill="none"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
      />
    </Svg>
  )
}

export function TimerIcon({ size = 22, color = '#eef5fc' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={13} r={7.5} fill="none" stroke={color} strokeWidth={1.6} />
      <Path
        d="M12 9.5V13l2.2 1.6M10 3.5h4"
        fill="none"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export function ProgressGridIcon({ size = 22, color = '#eef5fc' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G fill={color}>
        <Rect x={4} y={4} width={4.2} height={4.2} rx={1.2} opacity={0.45} />
        <Rect x={9.9} y={4} width={4.2} height={4.2} rx={1.2} />
        <Rect x={15.8} y={4} width={4.2} height={4.2} rx={1.2} opacity={0.7} />
        <Rect x={4} y={9.9} width={4.2} height={4.2} rx={1.2} />
        <Rect x={9.9} y={9.9} width={4.2} height={4.2} rx={1.2} opacity={0.45} />
        <Rect x={15.8} y={9.9} width={4.2} height={4.2} rx={1.2} />
        <Rect x={4} y={15.8} width={4.2} height={4.2} rx={1.2} opacity={0.7} />
        <Rect x={9.9} y={15.8} width={4.2} height={4.2} rx={1.2} />
        <Rect x={15.8} y={15.8} width={4.2} height={4.2} rx={1.2} opacity={0.45} />
      </G>
    </Svg>
  )
}

export function FlameIcon({ size = 14, color = '#ffb985' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12 2.8c.4 3-1.6 4.6-3 6.3C7.6 10.8 6.5 12.6 6.5 15a5.5 5.5 0 0 0 11 0c0-2.2-1-3.9-2.2-5.2-.3 1.4-1 2.4-2.1 2.9.6-3.5-.2-7.2-1.2-9.9Z"
        fill={color}
      />
    </Svg>
  )
}

export function CheckIcon({ size = 14, color = '#091426', strokeWidth = 2.4 }: IconProps & { strokeWidth?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M5 12.5l4.2 4.2L19 7"
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export function ArrowIcon({ size = 16, color = '#eef5fc' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M5 12h13M13 6l6 6-6 6"
        fill="none"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export function ChevronIcon({ size = 14, color = 'rgba(238, 245, 252, 0.42)' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M6 9.5l6 6 6-6"
        fill="none"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export function PlusIcon({ size = 16, color = '#eef5fc' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12 5v14M5 12h14"
        fill="none"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
      />
    </Svg>
  )
}
