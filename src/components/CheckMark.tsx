import { useEffect, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { duration, easing, nativeDriver, spring } from '../lib/motion'
import { colors } from '../theme'
import { CheckIcon } from './Icons'

/**
 * The round habit checkbox. When it's ticked the sunset fill blooms out from the centre, the
 * tick pops in, and a soft ring ripples outward once.
 */
export function CheckMark({ done, size = 28 }: { done: boolean; size?: number }) {
  const fill = useRef(new Animated.Value(done ? 1 : 0)).current
  const ripple = useRef(new Animated.Value(1)).current
  const first = useRef(true)

  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (done) {
      fill.setValue(0)
      ripple.setValue(0)
      Animated.parallel([
        Animated.spring(fill, { toValue: 1, ...spring.pop, useNativeDriver: nativeDriver }),
        Animated.timing(ripple, {
          toValue: 1,
          duration: duration.slow + 120,
          easing: easing.out,
          useNativeDriver: nativeDriver,
        }),
      ]).start()
    } else {
      Animated.timing(fill, {
        toValue: 0,
        duration: duration.fast,
        easing: easing.in,
        useNativeDriver: nativeDriver,
      }).start()
    }
  }, [done, fill, ripple])

  const round = { width: size, height: size, borderRadius: size / 2 }

  return (
    <View style={[styles.mark, round]}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.ripple,
          round,
          {
            opacity: ripple.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.55, 0] }),
            transform: [{ scale: ripple.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] }) }],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.fill,
          round,
          {
            opacity: fill.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
            transform: [{ scale: fill.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
          },
        ]}
      >
        <Animated.View
          style={{
            transform: [{ scale: fill.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0.6, 1] }) }],
          }}
        >
          <CheckIcon size={size / 2} color={colors.ice} strokeWidth={2.6} />
        </Animated.View>
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  mark: {
    borderWidth: 1.5,
    borderColor: 'rgba(238, 245, 252, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fill: {
    position: 'absolute',
    top: -1.5,
    left: -1.5,
    backgroundColor: colors.sunset,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ripple: {
    position: 'absolute',
    top: -1.5,
    left: -1.5,
    borderWidth: 1.5,
    borderColor: colors.ember,
  },
})
