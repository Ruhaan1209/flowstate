import { BlurView } from 'expo-blur'
import { useRef, useState, type ComponentRef } from 'react'
import { Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import type { Habit } from '../content/habits'
import { GENERAL_FOCUS } from '../lib/focus'
import { hapticSelection } from '../lib/haptics'
import { duration, easing, nativeDriver, spring, useReducedMotion } from '../lib/motion'
import type { DayLog } from '../lib/tracker'
import { formatMinutes } from '../lib/tracker'
import { colors, focusColors, fonts } from '../theme'
import { ChevronIcon } from './Icons'
import { useFrameDimensions } from './PhoneFrame'
import { PressableScale } from './PressableScale'

/**
 * Daily focus card. The ring shows progress toward the goal, split into one colour per timed
 * habit so you can see at a glance where the time went. Tap it and the card zooms out of the
 * page into a panel in the middle of the screen, iOS-style, with everything behind it blurred:
 * a large ring and each habit's time and share. Tap anywhere outside the panel to close it.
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

type Rect = { x: number; y: number; width: number; height: number }

export default function FocusCard({ timed, day, goal }: { timed: Habit[]; day: DayLog; goal: number }) {
  const [open, setOpen] = useState(false)
  const [origin, setOrigin] = useState<Rect | null>(null)
  const [target, setTarget] = useState<Rect | null>(null)
  const cardRef = useRef<ComponentRef<typeof View>>(null)
  const panelRef = useRef<ComponentRef<typeof View>>(null)
  const progress = useRef(new Animated.Value(0)).current
  const closing = useRef(false)
  const reduced = useReducedMotion()
  const { width } = useFrameDimensions()

  const slices = slicesFor(timed, day)
  const focused = slices.reduce((sum, s) => sum + s.minutes, 0)
  const goalMet = focused >= goal
  const whole = Math.max(goal, focused, 1)

  const show = () => {
    hapticSelection()
    closing.current = false
    progress.setValue(0)
    setTarget(null)
    cardRef.current?.measureInWindow((x, y, w, h) => {
      setOrigin({ x, y, width: w, height: h })
      setOpen(true)
    })
  }

  // Once the centred panel has laid out, we know where it lands and can zoom out of the card.
  const onPanelLayout = () => {
    if (target) return
    panelRef.current?.measureInWindow((x, y, w, h) => {
      setTarget({ x, y, width: w, height: h })
      Animated.spring(progress, { toValue: 1, ...spring.sheet, useNativeDriver: nativeDriver }).start()
    })
  }

  const hide = () => {
    if (closing.current) return
    closing.current = true
    hapticSelection()
    Animated.timing(progress, {
      toValue: 0,
      duration: duration.base,
      easing: easing.inOut,
      useNativeDriver: nativeDriver,
    }).start(() => {
      setOpen(false)
      setTarget(null)
    })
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

  // Zoom transform: at 0 the panel sits exactly over the card on the page, at 1 it's centred.
  const zoom =
    origin && target && !reduced
      ? [
          {
            translateX: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [origin.x + origin.width / 2 - (target.x + target.width / 2), 0],
            }),
          },
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [origin.y + origin.height / 2 - (target.y + target.height / 2), 0],
            }),
          },
          {
            scaleX: progress.interpolate({ inputRange: [0, 1], outputRange: [origin.width / target.width, 1] }),
          },
          {
            scaleY: progress.interpolate({ inputRange: [0, 1], outputRange: [origin.height / target.height, 1] }),
          },
        ]
      : [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }]

  return (
    <>
      <View ref={cardRef} collapsable={false} style={[styles.cardSlot, open && styles.cardHidden]}>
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
            ref={panelRef}
            collapsable={false}
            onLayout={onPanelLayout}
            style={[
              styles.panel,
              { width: Math.min(width - 32, 380), opacity: target ? 1 : 0, transform: zoom },
            ]}
          >
            <Animated.View
              style={{
                opacity: progress.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, 0.2, 1] }),
              }}
            >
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
            </Animated.View>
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
  cardHidden: {
    opacity: 0,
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
