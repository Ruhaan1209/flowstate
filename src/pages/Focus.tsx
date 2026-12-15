import { LinearGradient } from 'expo-linear-gradient'
import { useEffect, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle } from 'react-native-svg'
import { FlameIcon } from '../components/Icons'
import { useFrameDimensions } from '../components/PhoneFrame'
import Postcard from '../components/Postcard'
import {
  GENERAL_FOCUS,
  NO_LIMIT_CAP,
  activeStore,
  elapsedMs,
  finish,
  formatTimer,
  limitOf,
  pause,
  resume,
  sessionsStore,
  start,
  type Session,
} from '../lib/focus'
import { hapticLight, hapticMedium, hapticSelection, hapticSuccess } from '../lib/haptics'
import { skyGradientColors, skyName } from '../lib/sky'
import { getItem, setItem } from '../lib/storage'
import { useStore } from '../lib/store'
import { focusMinutes, focusStreak, formatMinutes } from '../lib/tracker'
import { useHabits, useTracker } from '../lib/useTracker'
import { colors, GUTTER, TAB_BAR_HEIGHT, fonts } from '../theme'

const LENGTHS: { minutes: number | null; label: string }[] = [
  { minutes: 15, label: '15 min' },
  { minutes: 25, label: '25 min' },
  { minutes: 45, label: '45 min' },
  { minutes: 60, label: '1 h' },
  { minutes: null, label: 'No limit' },
]

const LAST_KEY = 'flowstate.focusLast'

function readLast(): { habitId?: string; planned?: number | null } {
  try {
    return JSON.parse(getItem(LAST_KEY) ?? '{}') ?? {}
  } catch {
    return {}
  }
}

function useNow(on: boolean, ms = 250) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!on) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(id)
  }, [on, ms])
  return now
}

function TimerRing({ progress, paused, size }: { progress: number; paused: boolean; size: number }) {
  const r = 46
  const c = 2 * Math.PI * r
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" style={styles.timerRing}>
      <Circle cx={50} cy={50} r={r} fill="none" stroke="rgba(238, 245, 252, 0.1)" strokeWidth={3.2} />
      <Circle
        cx={50}
        cy={50}
        r={r}
        fill="none"
        stroke={paused ? 'rgba(238, 245, 252, 0.45)' : colors.ember}
        strokeWidth={3.2}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - Math.min(1, progress))}
      />
    </Svg>
  )
}

function FocusGlow({ intensity }: { intensity: number }) {
  const opacity = 0.12 + Math.max(0, Math.min(1, intensity)) * 0.88
  return (
    <View style={[styles.glowWrap, { opacity }]} pointerEvents="none">
      <LinearGradient
        colors={[
          'transparent',
          'rgba(96, 82, 106, 0.04)',
          'rgba(132, 94, 102, 0.08)',
          'rgba(166, 106, 94, 0.14)',
          'rgba(190, 116, 88, 0.21)',
          'rgba(214, 128, 82, 0.34)',
        ]}
        locations={[0, 0.22, 0.4, 0.58, 0.74, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  )
}

export default function Focus() {
  const insets = useSafeAreaInsets()
  const { width } = useFrameDimensions()
  const active = useStore(activeStore)
  const allSessions = useStore(sessionsStore)
  const { log, today } = useTracker()
  const { timed, lookup, goal } = useHabits()
  const now = useNow(!!active && !active.pausedAt)

  const choices = [
    ...timed.map((h) => ({ id: h.id, label: h.label })),
    { id: GENERAL_FOCUS, label: 'General focus' },
  ]
  const [last] = useState(readLast)
  const [habitId, setHabitId] = useState(() =>
    last.habitId && choices.some((c) => c.id === last.habitId) ? last.habitId : choices[0].id,
  )
  const [planned, setPlanned] = useState<number | null>(last.planned === undefined ? 25 : last.planned)
  const [result, setResult] = useState<Session | null>(null)
  const [tooShort, setTooShort] = useState(false)
  const [confirmEnd, setConfirmEnd] = useState(false)

  const chosen = choices.some((c) => c.id === habitId) ? habitId : choices[0].id
  const labelOf = (id: string) => (id === GENERAL_FOCUS ? 'General focus' : (lookup[id]?.label ?? 'Focus'))

  const focusedToday = focusMinutes(log[today])
  const left = Math.max(0, goal - focusedToday)

  // Auto-finish when planned length (or cap) is reached
  useEffect(() => {
    if (!active) return
    const limitMs = limitOf(active) * 60_000
    const check = () => {
      if (elapsedMs(active) < limitMs) return
      const session = finish()
      if (session) {
        hapticSuccess()
        setResult(session)
      }
    }
    check()
    if (active.pausedAt) return
    const id = setTimeout(check, Math.max(0, limitMs - elapsedMs(active)) + 50)
    return () => clearTimeout(id)
  }, [active])

  useEffect(() => {
    if (!confirmEnd) return
    const id = setTimeout(() => setConfirmEnd(false), 3000)
    return () => clearTimeout(id)
  }, [confirmEnd])

  const begin = () => {
    hapticMedium()
    setItem(LAST_KEY, JSON.stringify({ habitId: chosen, planned }))
    setTooShort(false)
    setResult(null)
    start(chosen, planned)
  }

  const end = () => {
    if (!confirmEnd) {
      hapticLight()
      setConfirmEnd(true)
      return
    }
    setConfirmEnd(false)
    const session = finish()
    if (session) {
      hapticSuccess()
      setResult(session)
    } else {
      hapticLight()
      setTooShort(true)
    }
  }

  const topPad = Math.max(14, insets.top) + 24
  const bottomPad = TAB_BAR_HEIGHT + insets.bottom + 28

  /* ── Finished ── */
  if (result) {
    const met = focusedToday >= goal
    const streak = focusStreak(log, goal, today)
    const cardWidth = Math.min(width * 0.58, 232)
    return (
      <View style={styles.flex}>
        <FocusGlow intensity={1} />
        <ScrollView
          contentContainerStyle={[
            styles.doneContainer,
            { paddingTop: topPad, paddingBottom: bottomPad },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.doneCardWrap}>
            <Postcard
              minutes={result.minutes}
              habitLabel={labelOf(result.habitId)}
              startedAt={result.startedAt}
              dayFocus={focusedToday}
              goal={goal}
              reveal
              width={cardWidth}
            />
          </View>

          <Text style={styles.doneSky}>
            {skyName(result.minutes)}{' '}
            <Text style={styles.doneSkyHint}>· tap to flip</Text>
          </Text>

          <View style={styles.doneProgress}>
            <Text style={styles.doneLabel}>
              Daily focus <Text style={styles.doneLabelStrong}>{formatMinutes(focusedToday)}</Text> of{' '}
              {formatMinutes(goal)}
            </Text>
            <View style={styles.doneBar}>
              <View style={[styles.doneBarFill, { width: `${Math.min(100, (focusedToday / goal) * 100)}%` }]} />
            </View>
            <View style={styles.doneNoteRow}>
              {met ? (
                <>
                  <Text style={styles.doneNoteMet}>Goal reached.</Text>
                  <FlameIcon size={14} color={colors.peach} />
                  <Text style={styles.doneNoteMet}>{streak}-day streak</Text>
                </>
              ) : (
                <Text style={styles.doneNote}>{formatMinutes(left)} to go today</Text>
              )}
            </View>
          </View>

          <Pressable
            onPress={() => {
              hapticLight()
              setResult(null)
            }}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.btnPressed]}
          >
            <LinearGradient colors={['#ffffff', '#e8f0f8']} style={StyleSheet.absoluteFill} />
            <Text style={styles.primaryBtnText}>Done</Text>
          </Pressable>
        </ScrollView>
      </View>
    )
  }

  /* ── Running ── */
  if (active) {
    const limit = limitOf(active)
    const elapsed = elapsedMs(active, now)
    const progress = active.planned
      ? elapsed / (active.planned * 60_000)
      : (elapsed % 3_600_000) / 3_600_000
    const shown = active.planned ? active.planned * 60_000 - elapsed : elapsed
    const paused = !!active.pausedAt
    const dialSize = Math.min(width * 0.72, 286)

    return (
      <View style={[styles.runningContainer, { paddingTop: topPad, paddingBottom: bottomPad }]}>
        <FocusGlow intensity={active.planned ? progress : elapsed / (limit * 60_000)} />

        <Text style={styles.runningLabel}>{paused ? 'Paused' : labelOf(active.habitId)}</Text>

        <View style={[styles.dialWrap, { width: dialSize, height: dialSize }]}>
          <TimerRing progress={progress} paused={paused} size={dialSize} />
          <View style={styles.dialReadout} pointerEvents="none">
            <Text style={[styles.runningTime, paused && styles.runningTimePaused]}>
              {formatTimer(shown)}
            </Text>
            <Text style={styles.runningSub}>
              {active.planned ? `of ${formatMinutes(active.planned)}` : 'No limit'}
            </Text>
          </View>
        </View>

        <View style={styles.runningActions}>
          <Pressable
            onPress={() => {
              hapticMedium()
              if (paused) resume()
              else pause()
            }}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.btnPressed]}
          >
            <LinearGradient colors={['#ffffff', '#e8f0f8']} style={StyleSheet.absoluteFill} />
            <Text style={styles.primaryBtnText}>{paused ? 'Resume' : 'Pause'}</Text>
          </Pressable>

          <Pressable onPress={end} style={styles.secondaryBtn}>
            <Text style={[styles.secondaryBtnText, confirmEnd && styles.secondaryBtnConfirm]}>
              {confirmEnd ? 'Tap again to end' : 'End session'}
            </Text>
          </Pressable>
        </View>

        {!active.planned && (
          <Text style={styles.runningCap}>Stops by itself after {formatMinutes(NO_LIMIT_CAP)}</Text>
        )}
      </View>
    )
  }

  /* ── Setup ── */
  const sessions = allSessions[today] ?? []

  return (
    <View style={styles.flex}>
      <FocusGlow intensity={0} />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.setupContainer,
          { paddingTop: topPad, paddingBottom: bottomPad },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.title}>Focus</Text>
          <Text style={[styles.status, left === 0 && styles.statusMet]}>
            {left === 0
              ? 'Goal reached today. Anything more is a bonus.'
              : `${formatMinutes(left)} left to reach today’s goal`}
          </Text>
        </View>

        {tooShort && (
          <View style={styles.toast}>
            <Text style={styles.toastText}>
              That session was under a minute, so it wasn’t counted.
            </Text>
          </View>
        )}

        <View style={styles.pick}>
          <Text style={styles.pickTitle}>What are you focusing on?</Text>
          <View style={styles.pickChips}>
            {choices.map((c) => {
              const on = chosen === c.id
              return (
                <Pressable
                  key={c.id}
                  onPress={() => {
                    hapticSelection()
                    setHabitId(c.id)
                  }}
                  style={({ pressed }) => [
                    styles.chip,
                    on && styles.chipOn,
                    pressed && styles.chipPressed,
                  ]}
                >
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>{c.label}</Text>
                </Pressable>
              )
            })}
          </View>
        </View>

        <View style={styles.pick}>
          <Text style={styles.pickTitle}>How long?</Text>
          <View style={styles.pickChips}>
            {LENGTHS.map((l) => {
              const on = planned === l.minutes
              return (
                <Pressable
                  key={l.label}
                  onPress={() => {
                    hapticSelection()
                    setPlanned(l.minutes)
                  }}
                  style={({ pressed }) => [
                    styles.chip,
                    on && styles.chipOn,
                    pressed && styles.chipPressed,
                  ]}
                >
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>{l.label}</Text>
                </Pressable>
              )
            })}
          </View>
        </View>

        <Pressable
          onPress={begin}
          style={({ pressed }) => [styles.primaryBtn, styles.startBtn, pressed && styles.btnPressed]}
        >
          <LinearGradient colors={['#ffffff', '#e8f0f8']} style={StyleSheet.absoluteFill} />
          <Text style={styles.primaryBtnText}>Start focus</Text>
        </Pressable>

        {sessions.length > 0 && (
          <View>
            <Text style={styles.pickTitle}>Today’s sessions</Text>
            <View>
              {[...sessions].reverse().map((s, idx) => {
                const grad = skyGradientColors(s.minutes)
                return (
                  <View key={s.startedAt} style={[styles.sessionRow, idx === 0 && styles.sessionRowFirst]}>
                    <LinearGradient
                      colors={grad.colors}
                      locations={grad.locations}
                      style={styles.sessionSky}
                    />
                    <Text style={styles.sessionLabel} numberOfLines={1}>
                      {labelOf(s.habitId)}
                    </Text>
                    <Text style={styles.sessionMeta}>{formatMinutes(s.minutes)}</Text>
                    <Text style={[styles.sessionMeta, styles.sessionTime]}>
                      {new Date(s.startedAt).toLocaleTimeString([], {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </Text>
                  </View>
                )
              })}
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  glowWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '75%',
  },
  setupContainer: {
    paddingHorizontal: GUTTER,
  },
  header: {
    marginBottom: 28,
  },
  title: {
    marginBottom: 8,
    fontSize: 36,
    fontFamily: fonts.bold,
    letterSpacing: -1.2,
    lineHeight: 38,
    color: colors.ice,
  },
  status: {
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.textMuted,
  },
  statusMet: {
    color: colors.peach,
  },
  toast: {
    marginTop: -12,
    marginBottom: 20,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(238, 245, 252, 0.06)',
  },
  toastText: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textMuted,
  },
  pick: {
    marginBottom: 26,
  },
  pickTitle: {
    marginBottom: 12,
    fontSize: 13,
    fontFamily: fonts.medium,
    letterSpacing: 0.5,
    color: colors.haze,
  },
  pickChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(238, 245, 252, 0.14)',
    backgroundColor: colors.cardBgLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipOn: {
    borderColor: colors.ice,
    backgroundColor: colors.ice,
  },
  chipPressed: {
    transform: [{ scale: 0.96 }],
  },
  chipText: {
    fontSize: 15,
    fontFamily: fonts.medium,
    color: colors.ice,
  },
  chipTextOn: {
    color: colors.night900,
  },
  primaryBtn: {
    width: '100%',
    height: 56,
    borderRadius: 999,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#ff9650',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
    elevation: 10,
  },
  primaryBtnText: {
    fontSize: 16,
    fontFamily: fonts.bold,
    color: colors.night900,
  },
  startBtn: {
    marginTop: 6,
    marginBottom: 34,
  },
  btnPressed: {
    transform: [{ scale: 0.98 }],
  },
  secondaryBtn: {
    width: '100%',
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 15,
    fontFamily: fonts.medium,
    color: colors.haze,
  },
  secondaryBtnConfirm: {
    color: colors.peach,
    fontFamily: fonts.medium,
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  sessionRowFirst: {
    borderTopWidth: 0,
  },
  sessionSky: {
    width: 16,
    height: 21,
    borderRadius: 4,
    borderWidth: 0.5,
    borderColor: 'rgba(238, 245, 252, 0.14)',
  },
  sessionLabel: {
    flex: 1,
    fontSize: 15,
    fontFamily: fonts.medium,
    color: colors.ice,
  },
  sessionMeta: {
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  sessionTime: {
    minWidth: 74,
    textAlign: 'right',
  },
  /* Running */
  runningContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: GUTTER,
  },
  runningLabel: {
    marginBottom: 26,
    fontSize: 17,
    fontFamily: fonts.medium,
    color: colors.haze,
  },
  dialWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 40,
  },
  timerRing: {
    transform: [{ rotate: '-90deg' }],
  },
  dialReadout: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  runningTime: {
    fontSize: 54,
    fontFamily: fonts.bold,
    letterSpacing: -1.6,
    color: colors.ice,
    fontVariant: ['tabular-nums'],
  },
  runningTimePaused: {
    opacity: 0.45,
  },
  runningSub: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textMuted,
  },
  runningActions: {
    width: '100%',
    gap: 4,
  },
  runningCap: {
    marginTop: 10,
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textFaint,
  },
  /* Finished */
  doneContainer: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: GUTTER,
  },
  doneCardWrap: {
    marginBottom: 14,
  },
  doneSky: {
    marginBottom: 22,
    fontSize: 15,
    fontFamily: fonts.medium,
    color: colors.ice,
  },
  doneSkyHint: {
    fontFamily: fonts.medium,
    color: colors.textFaint,
  },
  doneProgress: {
    width: '100%',
    marginBottom: 22,
    paddingTop: 16,
    paddingHorizontal: 18,
    paddingBottom: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.cardBg,
  },
  doneLabel: {
    marginBottom: 12,
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textMuted,
  },
  doneLabelStrong: {
    color: colors.ice,
    fontFamily: fonts.bold,
  },
  doneBar: {
    height: 6,
    marginBottom: 12,
    borderRadius: 6,
    backgroundColor: 'rgba(238, 245, 252, 0.1)',
    overflow: 'hidden',
  },
  doneBarFill: {
    height: '100%',
    borderRadius: 6,
    backgroundColor: colors.ember,
  },
  doneNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  doneNote: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textMuted,
  },
  doneNoteMet: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.peach,
  },
})
