import { useEffect, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { duration, easing, nativeDriver } from '../lib/motion'
import { colors } from '../theme'
import { CheckIcon } from './Icons'

/**
 * The round habit checkbox. Ticking it is deliberately quiet: the fill and tick fade in
 * together with the faintest settle, no bounce or burst. Checking in should feel like
 * noting something down, not scoring a point.
 */
export function CheckMark({ done, size = 28 }: { done: boolean; size?: number }) {
  const fill = useRef(new Animated.Value(done ? 1 : 0)).current

  useEffect(() => {
    const anim = Animated.timing(fill, {
      toValue: done ? 1 : 0,
      duration: done ? duration.base : duration.fast,
      easing: done ? easing.out : easing.in,
      useNativeDriver: nativeDriver,
    })
    anim.start()
    return () => anim.stop()
  }, [done, fill])

  const round = { width: size, height: size, borderRadius: size / 2 }

  return (
    <View style={[styles.mark, round]}>
      <Animated.View
        style={[
          styles.fill,
          round,
          {
            opacity: fill,
            transform: [{ scale: fill.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }],
          },
        ]}
      >
        <CheckIcon size={size / 2} color={colors.ice} strokeWidth={2.6} />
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
})
