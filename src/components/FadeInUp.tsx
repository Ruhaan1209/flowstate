import { useEffect, useRef, type ReactNode } from 'react'
import { Animated, type StyleProp, type ViewStyle } from 'react-native'
import { duration, easing, nativeDriver, useReducedMotion } from '../lib/motion'

/**
 * Rises a few points and fades in on mount. Give siblings increasing `delay`s for a stagger.
 */
export function FadeInUp({
  delay = 0,
  distance = 14,
  style,
  children,
}: {
  delay?: number
  distance?: number
  style?: StyleProp<ViewStyle>
  children: ReactNode
}) {
  const reduced = useReducedMotion()
  const progress = useRef(new Animated.Value(0)).current

  useEffect(() => {
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: duration.entrance,
      delay,
      easing: easing.out,
      useNativeDriver: nativeDriver,
    })
    anim.start()
    return () => anim.stop()
  }, [progress, delay])

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [reduced ? 0 : distance, 0],
  })

  return (
    <Animated.View style={[style, { opacity: progress, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  )
}
