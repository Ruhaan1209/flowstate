import { useRef } from 'react'
import {
  Animated,
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { nativeDriver, spring } from '../lib/motion'

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

type Props = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>
  /** How far the surface sinks while held. Larger surfaces should sink less. */
  scaleTo?: number
}

/**
 * A Pressable that sinks under your finger and springs back on release, instead of snapping
 * between two fixed sizes. Layout is untouched: the scale rides on the Pressable itself.
 */
export function PressableScale({
  style,
  scaleTo = 0.96,
  disabled,
  onPressIn,
  onPressOut,
  ...rest
}: Props) {
  const scale = useRef(new Animated.Value(1)).current

  const to = (value: number) =>
    Animated.spring(scale, { toValue: value, ...spring.press, useNativeDriver: nativeDriver }).start()

  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...rest}
      disabled={disabled}
      onPressIn={(e: GestureResponderEvent) => {
        if (!disabled) to(scaleTo)
        onPressIn?.(e)
      }}
      onPressOut={(e: GestureResponderEvent) => {
        to(1)
        onPressOut?.(e)
      }}
      style={[style, { transform: [{ scale }] }]}
    />
  )
}
