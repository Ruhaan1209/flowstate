import { useState } from 'react'
import { LayoutAnimation, Platform, Pressable, StyleSheet, Text, UIManager, View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import type { Habit } from '../content/habits'
import { GENERAL_FOCUS } from '../lib/focus'
import { hapticSelection } from '../lib/haptics'
import type { DayLog } from '../lib/tracker'
import { formatMinutes } from '../lib/tracker'
import { colors, fonts } from '../theme'
import FocusPie from './FocusPie'
import { ChevronIcon } from './Icons'

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true)
}

/**
 * Daily focus card. Collapsed, a small pie shows which habits today's focus time came from,
 * with the unfilled part being what's left of the goal. Tap it and the card opens up: the ring grows into a chart of where today's focus time went, one colour per
 * timed habit, with a list of each habit's time and share below it.
 */
const SERIES = ['#e07f45', '#4f9ae6', '#e0699a', '#c48c2c', '#9a86ee', '#27b394']
const GENERAL = '#c9d3e0'
const OTHER = '#6b7385'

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

export default function FocusCard({ timed, day, goal }: { timed: Habit[]; day: DayLog; goal: number }) {
  const [open, setOpen] = useState(false)

  const slices = slicesFor(timed, day)
  const focused = slices.reduce((sum, s) => sum + s.minutes, 0)
  const goalMet = focused >= goal
  const whole = Math.max(goal, focused, 1)

  const toggle = () => {
    hapticSelection()
    if (Platform.OS !== 'web') {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut)
    }
    setOpen((o) => !o)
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

  const dialSize = open ? 176 : 80

  const note = goalMet
    ? focused > goal
      ? `Goal reached, ${formatMinutes(focused - goal)} over`
      : 'Goal reached. Streak kept.'
    : timed.length
      ? `${timed.map((h) => h.label).join(', ')} count toward this`
      : 'Focus sessions will count toward this'

  const renderPie = () => (
    <View style={[styles.dial, { width: dialSize, height: dialSize }]}>
      <FocusPie slices={slices} whole={whole} size={dialSize} />
    </View>
  )

  const renderRing = () => (
    <View style={[styles.dial, { width: dialSize, height: dialSize }, open && styles.dialOpen]}>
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
      {open && (
        <View style={styles.center} pointerEvents="none">
          <Text style={styles.centerValue}>{formatMinutes(focused)}</Text>
          <Text style={styles.centerGoal}>of {formatMinutes(goal)}</Text>
        </View>
      )}
    </View>
  )

  return (
    <Pressable
      onPress={toggle}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityLabel={open ? 'Hide focus breakdown' : 'Show where your focus time went'}
      style={({ pressed }) => [
        styles.card,
        open && styles.cardOpen,
        pressed && styles.cardPressed,
      ]}
    >
      {open ? (
        <>
          <View style={styles.head}>
            <Text style={styles.title}>Daily focus</Text>
            <View style={styles.chevronUp}>
              <ChevronIcon />
            </View>
          </View>

          {renderRing()}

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
                  <View style={[styles.row, slices.length === 0 && styles.rowFirst]}>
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
        </>
      ) : (
        <View style={styles.collapsedRow}>
          {renderPie()}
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
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    paddingVertical: 18,
    paddingHorizontal: 18,
    marginBottom: 28,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.cardBg,
  },
  cardOpen: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: 'rgba(7, 10, 18, 0.54)',
  },
  cardPressed: {
    transform: [{ scale: 0.985 }],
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
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  chevronUp: {
    transform: [{ rotate: '180deg' }],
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
