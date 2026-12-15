import { LinearGradient } from 'expo-linear-gradient'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Animated, Easing, PanResponder, StyleSheet, View, type LayoutChangeEvent } from 'react-native'
import { hapticLight, hapticSelection, hapticSuccess } from '../lib/haptics'
import { duration, easing, spring, useReducedMotion } from '../lib/motion'
import { colors } from '../theme'
import { ArrowIcon } from './Icons'

const HEIGHT = 72
const PAD = 10
const KNOB = HEIGHT - PAD * 2
/** How far along the track (0–1) the knob must be released to count as a swipe. */
const THRESHOLD = 0.85

/**
 * A slide-to-unlock pill. Drag the knob to the right and a sunset bar fills the track behind
 * it, like a loading bar you pour yourself. Let go past the threshold and it completes;
 * let go early and it springs back home.
 */
export function SwipeToEnter({
  label,
  onComplete,
  accessibilityLabel,
}: {
  label: ReactNode
  onComplete: () => void
  accessibilityLabel: string
}) {
  const reduced = useReducedMotion()
  const x = useRef(new Animated.Value(0)).current
  const nudge = useRef(new Animated.Value(0)).current
  const [trackWidth, setTrackWidth] = useState(0)
  const max = Math.max(1, trackWidth - KNOB - PAD * 2)
  const maxRef = useRef(max)
  maxRef.current = max
  const done = useRef(false)
  const touched = useRef(false)
  const passed = useRef(false)

  // Idle hint: until someone touches it, the knob leans to the right every few seconds.
  useEffect(() => {
    if (reduced) return
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(1400),
        Animated.timing(nudge, { toValue: 1, duration: 380, easing: easing.out, useNativeDriver: false }),
        Animated.timing(nudge, { toValue: 0, duration: 520, easing: Easing.bounce, useNativeDriver: false }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [nudge, reduced])

  const complete = () => {
    if (done.current) return
    done.current = true
    hapticSuccess()
    Animated.timing(x, {
      toValue: maxRef.current,
      duration: duration.fast,
      easing: easing.out,
      useNativeDriver: false,
    }).start(() => onComplete())
  }

  const reset = () =>
    Animated.spring(x, { toValue: 0, ...spring.sheet, useNativeDriver: false }).start()

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !done.current,
      onMoveShouldSetPanResponder: (_, g) => !done.current && Math.abs(g.dx) > 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        if (!touched.current) {
          touched.current = true
          nudge.stopAnimation()
          nudge.setValue(0)
        }
        hapticLight()
      },
      onPanResponderMove: (_, g) => {
        const next = Math.max(0, Math.min(maxRef.current, g.dx))
        x.setValue(next)
        const over = next / maxRef.current >= THRESHOLD
        if (over !== passed.current) {
          passed.current = over
          hapticSelection()
        }
      },
      onPanResponderRelease: (_, g) => {
        const progress = Math.max(0, g.dx) / maxRef.current
        // A quick flick counts too, as long as it made it past halfway.
        if (progress >= THRESHOLD || (progress > 0.5 && g.vx > 0.8)) complete()
        else {
          passed.current = false
          reset()
        }
      },
      onPanResponderTerminate: () => {
        passed.current = false
        reset()
      },
    }),
  ).current

  const onLayout = (e: LayoutChangeEvent) => setTrackWidth(e.nativeEvent.layout.width)

  const knobX = Animated.add(x, Animated.multiply(nudge, 12))
  const progress = x.interpolate({ inputRange: [0, max], outputRange: [0, 1], extrapolate: 'clamp' })

  return (
    <View
      style={styles.track}
      onLayout={onLayout}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint="Swipe right to continue"
      accessibilityActions={[{ name: 'activate' }, { name: 'increment' }]}
      onAccessibilityAction={() => complete()}
    >
      <LinearGradient colors={['#ffffff', '#e8f0f8']} style={StyleSheet.absoluteFill} />

      {/* The fill: starts as a pill around the knob and pours across the track. */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.fill,
          {
            width: Animated.add(knobX, KNOB + PAD * 2),
            opacity: progress.interpolate({ inputRange: [0, 0.04, 1], outputRange: [0, 1, 1] }),
          },
        ]}
      >
        <LinearGradient
          colors={[colors.peach, colors.horizon, colors.sunset]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={[
          styles.labelWrap,
          {
            opacity: progress.interpolate({ inputRange: [0, 0.5], outputRange: [1, 0], extrapolate: 'clamp' }),
            transform: [
              { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, 28] }) },
            ],
          },
        ]}
      >
        {label}
      </Animated.View>

      <Animated.View
        {...pan.panHandlers}
        style={[styles.knob, { transform: [{ translateX: knobX }] }]}
      >
        <ArrowIcon size={18} color={colors.ice} />
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    maxWidth: 340,
    height: HEIGHT,
    borderRadius: 999,
    overflow: 'hidden',
    justifyContent: 'center',
    shadowColor: '#ff9650',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.45,
    shadowRadius: 28,
    elevation: 12,
  },
  fill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: 999,
    overflow: 'hidden',
  },
  labelWrap: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: KNOB + PAD * 2,
    right: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  knob: {
    position: 'absolute',
    left: PAD,
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: colors.night900,
    alignItems: 'center',
    justifyContent: 'center',
    // On web, show a grab cursor and stop the browser from scrolling or selecting on drag.
    cursor: 'grab',
    touchAction: 'none',
    userSelect: 'none',
  } as object,
})
