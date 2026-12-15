import { useState } from 'react'
import { LayoutAnimation, Platform, Pressable, StyleSheet, Text, UIManager, View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import type { Habit } from '../content/habits'
import { GENERAL_FOCUS } from '../lib/focus'
import { hapticSelection } from '../lib/haptics'
import { formatMinutes, type Log } from '../lib/tracker'
import { colors, fonts } from '../theme'
import FocusPie from './FocusPie'
import { ChevronIcon } from './Icons'

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true)
}

/**
 * Range focus ring for the Progress page. Shows how focus time over the active range
 * (Weekly / Monthly / Yearly) splits across timed habits. Collapsed, it's a small pie with the
 * total beside it; tap to expand into the ring with the per-habit breakdown.
 */
const SERIES = ['#e07f45', '#4f9ae6', '#e0699a', '#c48c2c', '#9a86ee', '#27b394']
const GENERAL = '#c9d3e0'
const OTHER = '#6b7385'

const R = 34
const STROKE = 5.5
const C = 2 * Math.PI * R
const SLICE_GAP = STROKE + 2.5

type Slice = { id: string; label: string; minutes: number; color: string }

function slicesForRange(timed: Habit[], log: Log, startKey: string, endKey: string): Slice[] {
  const totals = new Map<string, number>()

  for (const [day, entry] of Object.entries(log)) {
    if (day < startKey || day > endKey) continue
    for (const [habitId, item] of Object.entries(entry)) {
      if (!item.minutes) continue
      totals.set(habitId, (totals.get(habitId) ?? 0) + item.minutes)
    }
  }

  const slices: Slice[] = []
  let other = 0
  const handled = new Set<string>()

  timed.forEach((habit, i) => {
    const minutes = totals.get(habit.id) ?? 0
    handled.add(habit.id)
    if (!minutes) return
    if (i < SERIES.length) slices.push({ id: habit.id, label: habit.label, minutes, color: SERIES[i] })
    else other += minutes
  })

  for (const [habitId, minutes] of totals.entries()) {
    if (handled.has(habitId) || habitId === GENERAL_FOCUS) continue
    other += minutes
  }

  if (other) slices.push({ id: 'other', label: 'Other', minutes: other, color: OTHER })
  const general = totals.get(GENERAL_FOCUS) ?? 0
  if (general) slices.push({ id: GENERAL_FOCUS, label: 'General focus', minutes: general, color: GENERAL })
  return slices
}

export default function RangeFocusCard({
  timed,
  log,
  startKey,
  endKey,
  periodLabel,
}: {
  timed: Habit[]
  log: Log
  startKey: string
  endKey: string
  periodLabel: string
}) {
  const [open, setOpen] = useState(false)

  const slices = slicesForRange(timed, log, startKey, endKey)
  const focused = slices.reduce((sum, s) => sum + s.minutes, 0)
  const whole = Math.max(focused, 1)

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

  const dialSize = 180

  return (
    <Pressable
      onPress={toggle}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityLabel={open ? 'Hide focus breakdown' : 'Show where your focus time went'}
      style={({ pressed }) => [styles.card, open && styles.cardOpen, pressed && styles.cardPressed]}
    >
      {open ? (
        <>
          <View style={styles.head}>
            <Text style={styles.title}>Focus breakdown</Text>
            <View style={styles.chevronUp}>
              <ChevronIcon />
            </View>
          </View>

          <View style={[styles.dial, { width: dialSize, height: dialSize }]}>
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
            <View style={styles.center} pointerEvents="none">
              <Text style={[styles.centerValue, styles.centerValueOpen]}>
                {focused > 0 ? formatMinutes(focused) : '0 min'}
              </Text>
              <Text style={styles.centerLabel}>{periodLabel}</Text>
            </View>
          </View>
        </>
      ) : (
        <View style={styles.collapsedRow}>
          <FocusPie slices={slices} whole={whole} size={80} />
          <View style={styles.textCol}>
            <View style={styles.titleRow}>
              <Text style={styles.title}>Focus breakdown</Text>
              <ChevronIcon />
            </View>
            <Text style={styles.value}>{focused > 0 ? formatMinutes(focused) : '0 min'}</Text>
            <Text style={styles.note}>Focused {periodLabel}</Text>
          </View>
        </View>
      )}

      {open && (
        <View style={styles.breakdownWrap}>
          {slices.length === 0 ? (
            <Text style={styles.empty}>No focus time logged {periodLabel} yet.</Text>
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
            </View>
          )}
        </View>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    paddingVertical: 16,
    paddingHorizontal: 18,
    marginBottom: 22,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.cardBg,
  },
  cardOpen: {
    paddingBottom: 18,
    backgroundColor: 'rgba(7, 10, 18, 0.54)',
  },
  cardPressed: {
    transform: [{ scale: 0.985 }],
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: {
    fontFamily: fonts.medium,
    fontSize: 13,
    letterSpacing: 0.5,
    color: colors.haze,
  },
  chevronUp: {
    transform: [{ rotate: '180deg' }],
  },
  collapsedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  textCol: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  value: {
    fontSize: 22,
    fontFamily: fonts.bold,
    letterSpacing: -0.4,
    color: colors.ice,
    fontVariant: ['tabular-nums'],
    marginBottom: 6,
  },
  note: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
  },
  dial: {
    position: 'relative',
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 6,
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
    paddingHorizontal: 12,
  },
  centerValue: {
    fontFamily: fonts.bold,
    fontSize: 16,
    letterSpacing: -0.4,
    color: colors.ice,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  centerValueOpen: {
    fontSize: 20,
  },
  centerLabel: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  breakdownWrap: {
    width: '100%',
    marginTop: 14,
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
  rowLabel: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.ice,
  },
  rowMinutes: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  rowShare: {
    width: 44,
    textAlign: 'right',
    fontFamily: fonts.regular,
    fontSize: 14,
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
})
