import { BlurView } from 'expo-blur'
import { useEffect, useRef, useState } from 'react'
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import type { Habit } from '../content/habits'
import { GENERAL_FOCUS } from '../lib/focus'
import { hapticSelection } from '../lib/haptics'
import { nativeDriver, useReducedMotion } from '../lib/motion'
import type { DayLog } from '../lib/tracker'
import { formatMinutes } from '../lib/tracker'
import { colors, focusColors, fonts } from '../theme'
import { ChevronIcon } from './Icons'
import { useFrameDimensions } from './PhoneFrame'
import { PressableScale } from './PressableScale'

/**
 * Daily focus card. The ring shows progress toward the goal, split into one colour per timed
 * habit so you can see at a glance where the time went. Tap it and a panel fades up in the
 * middle of the screen, the standard iOS way, while everything behind it blurs: a large ring
 * and each habit's time and share. Tap anywhere outside the panel to close it.
 */
const SERIES = focusColors.series
const GENERAL = focusColors.general
const OTHER = focusColors.other

const R = 34
const STROKE = 6
const C = 2 * Math.PI * R
const SLICE_GAP = STROKE + 2.5

type Slice = { id: string; label: string; minutes: number; color: string }

function slicesFor(timed: Habit[], day: DayLog): Slice[] {
  const slices: Slice[] = []
  let other = 0
  timed.forEach((habit, i) => {
    const minutes = day[habit.id]?.minutes ?? 0
    if (!minutes) return
    if (i < SERIES.length) slices.push({ id: habit.id, label: habit.label, minutes, color: SERIES[i] })
    else other += minutes
  })
  if (other) slices.push({ id: 'other', label: 'Other', minutes: other, color: OTHER })
  const general = day[GENERAL_FOCUS]?.minutes ?? 0
  if (general) slices.push({ id: GENERAL_FOCUS, label: 'General focus', minutes: general, color: GENERAL })
  return slices
}

/** UIKit's default presentation curve and timings: quick to start, long soft landing, no overshoot. */
const IOS_EASE = Easing.bezier(0.32, 0.72, 0, 1)
const IOS_PRESENT = 380
const IOS_DISMISS = 260

export default function FocusCard({ timed, day, goal }: { timed: Habit[]; day: DayLog; goal: number }) {
  const [open, setOpen] = useState(false)
  const progress = useRef(new Animated.Value(0)).current
  const closing = useRef(false)
  const reduced = useReducedMotion()
  const { width } = useFrameDimensions()

  useEffect(() => {
    if (!open) return
    Animated.timing(progress, {
      toValue: 1,
      duration: IOS_PRESENT,
      easing: IOS_EASE,
      useNativeDriver: nativeDriver,
    }).start()
  }, [open, progress])

  const slices = slicesFor(timed, day)
  const focused = slices.reduce((sum, s) => sum + s.minutes, 0)
  const goalMet = focused >= goal
  const whole = Math.max(goal, focused, 1)

  const show = () => {
    hapticSelection()
    closing.current = false
    progress.setValue(0)
    setOpen(true)
  }

  const hide = () => {
    if (closing.current) return
    closing.current = true
    Animated.timing(progress, {
      toValue: 0,
      duration: IOS_DISMISS,
      easing: IOS_EASE,
      useNativeDriver: nativeDriver,
    }).start(() => setOpen(false))
  }

  let start = 0
  const arcs = slices.map((slice) => {
    const length = (slice.minutes / whole) * C
    const gap = slices.length > 1 ? SLICE_GAP : 0
    const arc = {
      ...slice,
      dash: Math.max(0.01, length - gap),
      offset: -(start + gap / 2),
    }
    start += length
    return arc
  })

  const note = goalMet
    ? focused > goal
      ? `Goal reached, ${formatMinutes(focused - goal)} over`
      : 'Goal reached. Streak kept.'
    : timed.length
      ? `${timed.map((h) => h.label).join(', ')} count toward this`
      : 'Focus sessions will count toward this'

  const renderRing = (big: boolean) => {
    const dialSize = big ? 188 : 80
    return (
      <View style={[styles.dial, { width: dialSize, height: dialSize }, big && styles.dialOpen]}>
        <Svg width={dialSize} height={dialSize} viewBox="0 0 80 80" style={styles.ring}>
          <Circle cx={40} cy={40} r={R} fill="none" stroke="rgba(238, 245, 252, 0.1)" strokeWidth={STROKE} />
          {arcs.map((arc) => (
            <Circle
              key={arc.id}
              cx={40}
              cy={40}
              r={R}
              fill="none"
              stroke={arc.color}
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={`${arc.dash} ${C}`}
              strokeDashoffset={arc.offset}
            />
          ))}
        </Svg>
        {big && (
          <View style={styles.center} pointerEvents="none">
            <Text style={styles.centerValue}>{formatMinutes(focused)}</Text>
            <Text style={styles.centerGoal}>of {formatMinutes(goal)}</Text>
          </View>
        )}
      </View>
    )
  }

  return (
    <>
      <View style={styles.cardSlot}>
        <PressableScale
          onPress={show}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel="Show where your focus time went"
          scaleTo={0.985}
          style={styles.card}
        >
          <View style={styles.collapsedRow}>
            {renderRing(false)}
            <View style={styles.textCol}>
              <View style={styles.titleRow}>
                <Text style={styles.title}>Daily focus</Text>
                <ChevronIcon />
              </View>
              <Text style={styles.value}>
                {formatMinutes(focused)}{' '}
                <Text style={styles.valueGoal}>of {formatMinutes(goal)}</Text>
              </Text>
              <Text style={[styles.note, goalMet && styles.noteMet]} numberOfLines={2}>
                {note}
              </Text>
            </View>
          </View>
        </PressableScale>
      </View>

      <Modal visible={open} transparent animationType="none" statusBarTranslucent onRequestClose={hide}>
        <View style={styles.overlay}>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: progress }]} pointerEvents="none">
            <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
            <View style={styles.dim} />
          </Animated.View>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={hide}
            accessibilityRole="button"
            accessibilityLabel="Close focus breakdown"
          />

          <Animated.View
            style={[
              styles.panel,
              {
                width: Math.min(width - 32, 380),
                opacity: progress,
                transform: [
                  {
                    scale: progress.interpolate({
                      inputRange: [0, 1],
                      outputRange: [reduced ? 1 : 0.94, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <View>
              <Text style={styles.panelTitle}>Daily focus</Text>

              {renderRing(true)}

              <View style={styles.breakdownWrap}>
                {slices.length === 0 ? (
                  <Text style={styles.empty}>
                    Log time on a habit and you’ll see how your focus splits up here.
                  </Text>
                ) : (
                  <View>
                    {slices.map((slice, i) => (
                      <View key={slice.id} style={[styles.row, i === 0 && styles.rowFirst]}>
                        <View style={[styles.swatch, { backgroundColor: slice.color }]} />
                        <Text style={styles.rowLabel} numberOfLines={1}>
                          {slice.label}
                        </Text>
                        <Text style={styles.rowMinutes}>{formatMinutes(slice.minutes)}</Text>
                        <Text style={styles.rowShare}>{Math.round((slice.minutes / focused) * 100)}%</Text>
                      </View>
                    ))}
                    {!goalMet && (
                      <View style={styles.row}>
                        <View style={styles.swatchEmpty} />
                        <Text style={[styles.rowLabel, styles.rowLabelMuted]}>Still to go</Text>
                        <Text style={styles.rowMinutes}>{formatMinutes(goal - focused)}</Text>
                        <Text style={styles.rowShare} />
                      </View>
                    )}
                  </View>
                )}
                {goalMet && <Text style={styles.breakdownNote}>{note}</Text>}
              </View>
            </View>
          </Animated.View>
        </View>
      </Modal>
    </>
  )
}

const styles = StyleSheet.create({
  cardSlot: {
    marginBottom: 28,
  },
  card: {
    paddingVertical: 18,
    paddingHorizontal: 18,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.cardBg,
  },
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(4, 7, 14, 0.45)',
  },
  panel: {
    paddingTop: 20,
    paddingBottom: 18,
    paddingHorizontal: 20,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: 'rgba(14, 22, 38, 0.92)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 24 },
    shadowOpacity: 0.5,
    shadowRadius: 40,
    elevation: 24,
  },
  panelTitle: {
    fontSize: 13,
    fontFamily: fonts.medium,
    letterSpacing: 0.5,
    color: colors.haze,
    textAlign: 'center',
  },
  collapsedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  dial: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialOpen: {
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 22,
  },
  ring: {
    transform: [{ rotate: '-90deg' }],
  },
  center: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerValue: {
    fontSize: 24,
    fontFamily: fonts.bold,
    letterSpacing: -0.5,
    color: colors.ice,
    fontVariant: ['tabular-nums'],
  },
  centerGoal: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  title: {
    fontSize: 13,
    fontFamily: fonts.medium,
    letterSpacing: 0.5,
    color: colors.haze,
  },
  textCol: {
    flex: 1,
  },
  value: {
    fontSize: 22,
    fontFamily: fonts.bold,
    letterSpacing: -0.4,
    color: colors.ice,
    fontVariant: ['tabular-nums'],
    marginBottom: 6,
  },
  valueGoal: {
    fontSize: 15,
    fontFamily: fonts.medium,
    color: colors.textMuted,
  },
  note: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
  },
  noteMet: {
    color: colors.peach,
  },
  breakdownWrap: {
    width: '100%',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  rowFirst: {
    borderTopWidth: 0,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  swatchEmpty: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: 'rgba(238, 245, 252, 0.3)',
  },
  rowLabel: {
    flex: 1,
    fontSize: 15,
    fontFamily: fonts.medium,
    color: colors.ice,
  },
  rowLabelMuted: {
    fontFamily: fonts.medium,
    color: colors.textMuted,
  },
  rowMinutes: {
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  rowShare: {
    width: 44,
    textAlign: 'right',
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  empty: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    color: colors.textMuted,
  },
  breakdownNote: {
    marginTop: 8,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    color: colors.peach,
  },
})
