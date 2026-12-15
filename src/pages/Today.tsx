import Slider from '@react-native-community/slider'
import { LinearGradient } from 'expo-linear-gradient'
import { useEffect, useRef, useState, type ComponentRef } from 'react'
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BottomSheet } from '../components/BottomSheet'
import FocusCard from '../components/FocusCard'
import { CheckIcon, FlameIcon, PlusIcon } from '../components/Icons'
import { HABITS, HABIT_GROUPS, type Habit } from '../content/habits'
import { makeCustomHabit, type CustomKind } from '../lib/customHabits'
import { greeting } from '../lib/greeting'
import { hapticLight, hapticSelection, hapticSuccess } from '../lib/haptics'
import { getName } from '../lib/profile'
import {
  focusStreak,
  formatClock,
  formatMinutes,
  habitStreak,
  type HabitEntry,
  type Settings,
} from '../lib/tracker'
import { answersStore, customHabitsStore, useHabits, useTracker } from '../lib/useTracker'
import { colors, GUTTER, TAB_BAR_HEIGHT, fonts } from '../theme'

function statusText(habit: Habit, entry: HabitEntry | undefined, settings: Settings): string {
  switch (habit.kind) {
    case 'timed':
      return entry?.minutes ? formatMinutes(entry.minutes) : habit.hint
    case 'count':
      return `${entry?.count ?? 0} of ${habit.target} ${habit.unit}`
    case 'wake':
      if (entry?.time == null) return `Goal: up by ${formatClock(settings.wakeTarget)}`
      return entry.done
        ? `Up at ${formatClock(entry.time)}`
        : `Up at ${formatClock(entry.time)} · goal ${formatClock(settings.wakeTarget)}`
    case 'check':
      return entry?.done ? 'Done' : habit.hint
  }
}

/* ─────────────────────────────── Log sheet ─────────────────────────────── */

const WAKE_TIMES = Array.from({ length: (12 * 60 - 4 * 60) / 15 + 1 }, (_, i) => 4 * 60 + i * 15)
const QUICK_MINUTES = [15, 30, 45, 60]
const MAX_MINUTES = 180

function WakeTimes({ time, goal, onPick }: { time: number; goal: number; onPick: (t: number) => void }) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)

  useEffect(() => {
    const idx = WAKE_TIMES.indexOf(time)
    if (idx >= 0) {
      setTimeout(() => {
        scrollRef.current?.scrollTo({ x: Math.max(0, idx * 92 - 110), animated: false })
      }, 60)
    }
  }, [])

  const diff = time - goal
  const note =
    diff <= 0
      ? diff === 0
        ? 'Right on your goal'
        : `${formatMinutes(-diff)} before your goal`
      : `${formatMinutes(diff)} after your goal`

  return (
    <View>
      <Text style={[styles.sheetValue, styles.wakeValue]}>{formatClock(time)}</Text>
      <Text style={[styles.wakeNote, diff <= 0 && styles.wakeNoteOk]}>{note}</Text>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.wakeTimesRow}
        style={styles.wakeTimesScroll}
      >
        {WAKE_TIMES.map((t) => {
          const on = t === time
          const isGoal = t === goal
          return (
            <View key={t} style={styles.wakeChipWrap}>
              <Pressable
                onPress={() => {
                  hapticSelection()
                  onPick(t)
                }}
                style={({ pressed }) => [
                  styles.quickChip,
                  styles.wakeChip,
                  on && styles.quickChipOn,
                  pressed && styles.chipPressed,
                ]}
              >
                <Text style={[styles.quickChipText, on && styles.quickChipTextOn]}>
                  {formatClock(t)}
                </Text>
              </Pressable>
              {isGoal && <View style={styles.wakeGoalDot} />}
            </View>
          )
        })}
      </ScrollView>
    </View>
  )
}

function LogSheet({
  habit,
  entry,
  settings,
  onSave,
  onSettings,
  onClose,
}: {
  habit: Habit
  entry: HabitEntry | undefined
  settings: Settings
  onSave: (entry: HabitEntry | null) => void
  onSettings: (next: Settings) => void
  onClose: () => void
}) {
  const [minutes, setMinutes] = useState(entry?.minutes ?? 30)
  const [count, setCount] = useState(entry?.count ?? 0)
  const [time, setTime] = useState(entry?.time ?? settings.wakeTarget)

  const entryFor = (): HabitEntry | null => {
    if (habit.kind === 'timed') return minutes > 0 ? { minutes, done: true } : null
    if (habit.kind === 'count') return count > 0 ? { count, done: count >= (habit.target ?? 1) } : null
    if (habit.kind === 'wake') return { time, done: time <= settings.wakeTarget }
    return null
  }

  const shiftTarget = (by: number) => {
    hapticSelection()
    onSettings({
      ...settings,
      wakeTarget: Math.max(4 * 60, Math.min(11 * 60, settings.wakeTarget + by)),
    })
  }

  return (
    <BottomSheet visible title={habit.prompt} onClose={onClose}>
      {habit.kind === 'timed' && (
        <View style={styles.sheetBody}>
          <Text style={styles.sheetValue}>{minutes ? formatMinutes(minutes) : 'None'}</Text>
          <Slider
            minimumValue={0}
            maximumValue={MAX_MINUTES}
            step={5}
            value={minutes}
            onValueChange={(v) => setMinutes(Math.round(v))}
            minimumTrackTintColor={colors.ember}
            maximumTrackTintColor="rgba(238, 245, 252, 0.14)"
            thumbTintColor={colors.ice}
            style={styles.slider}
          />
          <View style={styles.quickGrid}>
            {QUICK_MINUTES.map((m) => {
              const on = minutes === m
              return (
                <Pressable
                  key={m}
                  onPress={() => {
                    hapticSelection()
                    setMinutes(m)
                  }}
                  style={({ pressed }) => [
                    styles.quickChip,
                    styles.quickGridItem,
                    on && styles.quickChipOn,
                    pressed && styles.chipPressed,
                  ]}
                >
                  <Text style={[styles.quickChipText, on && styles.quickChipTextOn]}>
                    {formatMinutes(m)}
                  </Text>
                </Pressable>
              )
            })}
          </View>
        </View>
      )}

      {habit.kind === 'count' && (
        <View style={styles.sheetBody}>
          <View style={styles.stepper}>
            <Pressable
              disabled={count === 0}
              onPress={() => {
                hapticSelection()
                setCount((c) => Math.max(0, c - 1))
              }}
              style={({ pressed }) => [
                styles.stepperBtn,
                count === 0 && styles.btnDisabled,
                pressed && count > 0 && styles.chipPressed,
              ]}
            >
              <Text style={styles.stepperBtnText}>−</Text>
            </Pressable>
            <Text style={[styles.sheetValue, styles.stepperValue]}>
              {count}
              <Text style={styles.stepperOf}> of {habit.target}</Text>
            </Text>
            <Pressable
              onPress={() => {
                hapticSelection()
                setCount((c) => Math.min(Math.max(30, (habit.target ?? 1) * 3), c + 1))
              }}
              style={({ pressed }) => [styles.stepperBtn, pressed && styles.chipPressed]}
            >
              <Text style={styles.stepperBtnText}>+</Text>
            </Pressable>
          </View>
        </View>
      )}

      {habit.kind === 'wake' && (
        <View style={styles.sheetBody}>
          <WakeTimes time={time} goal={settings.wakeTarget} onPick={setTime} />
          <View style={styles.targetRow}>
            <Text style={styles.targetLabel}>Your goal: up by {formatClock(settings.wakeTarget)}</Text>
            <View style={styles.targetAdjust}>
              <Pressable
                onPress={() => shiftTarget(-15)}
                style={({ pressed }) => [styles.targetBtn, pressed && styles.chipPressed]}
              >
                <Text style={styles.targetBtnText}>−</Text>
              </Pressable>
              <Pressable
                onPress={() => shiftTarget(15)}
                style={({ pressed }) => [styles.targetBtn, pressed && styles.chipPressed]}
              >
                <Text style={styles.targetBtnText}>+</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      <View style={styles.sheetActions}>
        <Pressable
          onPress={() => {
            hapticSuccess()
            onSave(entryFor())
            onClose()
          }}
          style={({ pressed }) => [styles.sheetSave, pressed && styles.btnPressed]}
        >
          <LinearGradient colors={['#ffffff', '#e8f0f8']} style={StyleSheet.absoluteFill} />
          <Text style={styles.sheetSaveText}>Save</Text>
        </Pressable>
        {entry && (
          <Pressable
            onPress={() => {
              hapticLight()
              onSave(null)
              onClose()
            }}
            style={styles.sheetClear}
          >
            <Text style={styles.sheetClearText}>Clear today’s entry</Text>
          </Pressable>
        )}
      </View>
    </BottomSheet>
  )
}

/* ─────────────────────────────── Add habits sheet ─────────────────────────────── */

function howTracked(habit: Habit): string {
  switch (habit.kind) {
    case 'timed':
      return 'Timed · adds to daily focus'
    case 'count':
      return `${habit.target} ${habit.unit} a day`
    case 'wake':
      return 'Log what time you got up'
    case 'check':
      return 'One tap a day'
  }
}

const TRACK_OPTIONS: { kind: CustomKind; label: string; note: string }[] = [
  { kind: 'timed', label: 'Time', note: 'Adds to daily focus' },
  { kind: 'count', label: 'Count', note: 'Like 10 pages' },
  { kind: 'check', label: 'One tap', note: 'Did it or didn’t' },
]

function AddHabitsSheet({
  added,
  custom,
  onAdd,
  onCreate,
  onClose,
}: {
  added: string[]
  custom: Habit[]
  onAdd: (ids: string[]) => void
  onCreate: (habit: Habit) => void
  onClose: () => void
}) {
  const [mode, setMode] = useState<'library' | 'create'>('library')
  const [picked, setPicked] = useState<string[]>([])
  const [name, setName] = useState('')
  const [kind, setKind] = useState<CustomKind>('timed')
  const [target, setTarget] = useState(10)
  const [unit, setUnit] = useState('')

  const toggle = (id: string) => {
    hapticSelection()
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  }

  const notAdded = (h: Habit) => !added.includes(h.id)
  const sections = [
    ...HABIT_GROUPS.map((group) => ({
      title: group,
      habits: Object.values(HABITS).filter((h) => h.group === group && notAdded(h)),
    })),
    { title: 'Your own', habits: custom.filter(notAdded) },
  ].filter((section) => section.habits.length)

  const canCreate = name.trim().length > 0

  return (
    <BottomSheet
      visible
      title={mode === 'library' ? 'Add a habit' : 'Create your own'}
      onClose={onClose}
    >
      {mode === 'library' ? (
        <>
          <ScrollView style={styles.libraryScroll} contentContainerStyle={styles.libraryContent} showsVerticalScrollIndicator={false}>
            {sections.length === 0 && (
              <Text style={styles.libraryEmpty}>You’ve added every habit in the library.</Text>
            )}
            {sections.map((section) => (
              <View key={section.title} style={styles.libraryGroup}>
                <Text style={styles.libraryHeading}>{section.title}</Text>
                <View style={styles.habitsList}>
                  {section.habits.map((habit) => {
                    const on = picked.includes(habit.id)
                    return (
                      <Pressable
                        key={habit.id}
                        onPress={() => toggle(habit.id)}
                        style={({ pressed }) => [
                          styles.habitRow,
                          styles.libraryRow,
                          on && styles.libraryRowOn,
                          pressed && styles.rowPressed,
                        ]}
                      >
                        <View style={styles.habitText}>
                          <Text style={styles.habitLabel}>{habit.label}</Text>
                          <Text style={styles.habitStatusText}>{howTracked(habit)}</Text>
                        </View>
                        <View style={[styles.habitMark, on && styles.habitMarkDone]}>
                          {on && <CheckIcon size={14} color={colors.night900} />}
                        </View>
                      </Pressable>
                    )
                  })}
                </View>
              </View>
            ))}

            <Pressable
              onPress={() => {
                hapticLight()
                setMode('create')
              }}
              style={({ pressed }) => [styles.libraryCreate, pressed && styles.rowPressed]}
            >
              <View style={styles.libraryCreateIcon}>
                <PlusIcon size={14} color={colors.ice} />
              </View>
              <Text style={styles.libraryCreateText}>Create your own</Text>
            </Pressable>
          </ScrollView>

          <View style={styles.sheetActions}>
            <Pressable
              disabled={!picked.length}
              onPress={() => {
                hapticSuccess()
                onAdd(picked)
                onClose()
              }}
              style={({ pressed }) => [
                styles.sheetSave,
                !picked.length && styles.btnDisabled,
                pressed && !!picked.length && styles.btnPressed,
              ]}
            >
              <LinearGradient colors={['#ffffff', '#e8f0f8']} style={StyleSheet.absoluteFill} />
              <Text style={styles.sheetSaveText}>
                {picked.length > 1 ? `Add ${picked.length} habits` : 'Add habit'}
              </Text>
            </Pressable>
          </View>
        </>
      ) : (
        <View>
          <Text style={styles.createLabel}>Name</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Practice guitar"
            placeholderTextColor={colors.textFaint}
            maxLength={32}
            autoFocus
            selectionColor={colors.ember}
            style={styles.createInput}
          />

          <Text style={styles.createLabel}>How will you track it?</Text>
          <View style={styles.createKinds}>
            {TRACK_OPTIONS.map((option) => {
              const on = kind === option.kind
              return (
                <Pressable
                  key={option.kind}
                  onPress={() => {
                    hapticSelection()
                    setKind(option.kind)
                  }}
                  style={[styles.createKind, on && styles.createKindOn]}
                >
                  <Text style={styles.createKindLabel}>{option.label}</Text>
                  <Text style={styles.createKindNote}>{option.note}</Text>
                </Pressable>
              )
            })}
          </View>

          {kind === 'count' && (
            <View style={styles.createTargetRow}>
              <View style={styles.stepperSmall}>
                <Pressable
                  disabled={target <= 1}
                  onPress={() => {
                    hapticSelection()
                    setTarget((t) => Math.max(1, t - 1))
                  }}
                  style={[styles.stepperSmallBtn, target <= 1 && styles.btnDisabled]}
                >
                  <Text style={styles.targetBtnText}>−</Text>
                </Pressable>
                <Text style={styles.stepperSmallVal}>{target}</Text>
                <Pressable
                  onPress={() => {
                    hapticSelection()
                    setTarget((t) => Math.min(100, t + 1))
                  }}
                  style={styles.stepperSmallBtn}
                >
                  <Text style={styles.targetBtnText}>+</Text>
                </Pressable>
              </View>
              <TextInput
                value={unit}
                onChangeText={setUnit}
                placeholder="times"
                placeholderTextColor={colors.textFaint}
                maxLength={16}
                selectionColor={colors.ember}
                style={[styles.createInput, styles.createUnitInput]}
              />
              <Text style={styles.createPerDay}>a day</Text>
            </View>
          )}

          <View style={styles.sheetActions}>
            <Pressable
              disabled={!canCreate}
              onPress={() => {
                if (!canCreate) return
                hapticSuccess()
                onCreate(makeCustomHabit(name, kind, target, unit))
                onClose()
              }}
              style={({ pressed }) => [
                styles.sheetSave,
                !canCreate && styles.btnDisabled,
                pressed && canCreate && styles.btnPressed,
              ]}
            >
              <LinearGradient colors={['#ffffff', '#e8f0f8']} style={StyleSheet.absoluteFill} />
              <Text style={styles.sheetSaveText}>Create habit</Text>
            </Pressable>
            <Pressable onPress={() => setMode('library')} style={styles.sheetClear}>
              <Text style={styles.sheetClearText}>Back to the library</Text>
            </Pressable>
          </View>
        </View>
      )}
    </BottomSheet>
  )
}

/* ─────────────────────────────── Today screen ─────────────────────────────── */

export default function Today() {
  const insets = useSafeAreaInsets()
  const [name] = useState(getName)
  const { log, today, settings, setEntry, setSettings } = useTracker()
  const { answers, custom, lookup, habitIds, habits, timed, goal } = useHabits()
  const [openId, setOpenId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const addHabits = (ids: string[]) => {
    const next = { ...answers, habits: [...habitIds, ...ids.filter((id) => !habitIds.includes(id))] }
    answersStore.set(next)
  }

  const createHabit = (habit: Habit) => {
    customHabitsStore.set([...custom, habit])
    addHabits([habit.id])
  }

  const day = log[today] ?? {}
  const dayStreak = focusStreak(log, goal, today)
  const doneCount = habits.filter((h) => day[h.id]?.done).length
  const dateLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
  const open = openId ? lookup[openId] : null

  const onRow = (habit: Habit) => {
    if (habit.kind === 'check') {
      hapticLight()
      setEntry(habit.id, day[habit.id]?.done ? null : { done: true })
    } else {
      hapticSelection()
      setOpenId(habit.id)
    }
  }

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[
        styles.today,
        {
          paddingTop: Math.max(14, insets.top) + 24,
          paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 28,
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.date}>{dateLabel}</Text>
          <Text style={styles.greeting}>{greeting(name)}</Text>
        </View>
        <View style={[styles.streakChip, !dayStreak && styles.streakChipCold]}>
          <FlameIcon size={15} color={dayStreak ? colors.peach : colors.textFaint} />
          <Text style={[styles.streakChipText, !dayStreak && styles.streakChipTextCold]}>
            {dayStreak}
          </Text>
        </View>
      </View>

      <FocusCard timed={timed} day={day} goal={goal} />

      <View>
        <View style={styles.habitsHead}>
          <View style={styles.habitsTitleRow}>
            <Text style={styles.habitsTitle}>Habits</Text>
            <Pressable
              onPress={() => {
                hapticLight()
                setAdding(true)
              }}
              accessibilityRole="button"
              accessibilityLabel="Add a habit"
              style={({ pressed }) => [styles.addBtn, pressed && styles.chipPressed]}
            >
              <PlusIcon size={15} color={colors.ice} />
            </Pressable>
          </View>
          {habits.length > 0 && (
            <Text style={styles.habitsCount}>
              {doneCount} of {habits.length} done
            </Text>
          )}
        </View>

        {habits.length === 0 ? (
          <Text style={styles.habitsEmpty}>No habits yet. Tap + to add one.</Text>
        ) : (
          <View style={styles.habitsList}>
            {habits.map((habit) => {
              const entry = day[habit.id]
              const done = !!entry?.done
              const streak = habitStreak(log, habit.id, today)
              return (
                <Pressable
                  key={habit.id}
                  onPress={() => onRow(habit)}
                  style={({ pressed }) => [styles.habitRow, pressed && styles.rowPressed]}
                >
                  <View style={styles.habitText}>
                    <Text style={[styles.habitLabel, done && styles.habitLabelDone]}>
                      {habit.label}
                    </Text>
                    <View style={styles.habitStatusRow}>
                      <Text style={styles.habitStatusText}>{statusText(habit, entry, settings)}</Text>
                      {streak >= 2 && (
                        <View style={styles.habitStreak}>
                          <FlameIcon size={11} color={colors.peach} />
                          <Text style={styles.habitStreakText}>{streak}</Text>
                        </View>
                      )}
                    </View>
                  </View>
                  <View style={[styles.habitMark, done && styles.habitMarkDone]}>
                    {done && <CheckIcon size={14} color={colors.night900} />}
                  </View>
                </Pressable>
              )
            })}
          </View>
        )}
      </View>

      {open && (
        <LogSheet
          key={open.id}
          habit={open}
          entry={day[open.id]}
          settings={settings}
          onSave={(entry) => setEntry(open.id, entry)}
          onSettings={setSettings}
          onClose={() => setOpenId(null)}
        />
      )}

      {adding && (
        <AddHabitsSheet
          added={habitIds}
          custom={custom}
          onAdd={addHabits}
          onCreate={createHabit}
          onClose={() => setAdding(false)}
        />
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  today: {
    paddingHorizontal: GUTTER,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 16,
    marginBottom: 24,
  },
  headerLeft: {
    flex: 1,
  },
  date: {
    marginBottom: 8,
    fontSize: 12.5,
    fontFamily: fonts.medium,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.haze,
  },
  greeting: {
    fontSize: 34,
    fontFamily: fonts.black,
    letterSpacing: -1.3,
    lineHeight: 36,
    color: colors.ice,
  },
  streakChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 32,
    paddingLeft: 10,
    paddingRight: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 152, 77, 0.28)',
    backgroundColor: 'rgba(255, 152, 77, 0.1)',
  },
  streakChipCold: {
    borderColor: colors.line,
    backgroundColor: 'rgba(238, 245, 252, 0.04)',
  },
  streakChipText: {
    fontSize: 14,
    fontFamily: fonts.bold,
    color: colors.peach,
    fontVariant: ['tabular-nums'],
  },
  streakChipTextCold: {
    color: colors.textFaint,
  },
  habitsHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  habitsTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  habitsTitle: {
    fontSize: 20,
    fontFamily: fonts.bold,
    letterSpacing: -0.4,
    color: colors.ice,
  },
  addBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(238, 245, 252, 0.18)',
    backgroundColor: 'rgba(238, 245, 252, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  habitsCount: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textMuted,
  },
  habitsEmpty: {
    fontFamily: fonts.regular,
    fontSize: 13.5,
    color: colors.textMuted,
  },
  habitsList: {
    gap: 8,
  },
  habitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 64,
    paddingVertical: 10,
    paddingLeft: 18,
    paddingRight: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(238, 245, 252, 0.1)',
    backgroundColor: colors.cardBgLight,
  },
  rowPressed: {
    transform: [{ scale: 0.985 }],
  },
  habitText: {
    flex: 1,
    gap: 3,
  },
  habitLabel: {
    fontSize: 16,
    fontFamily: fonts.medium,
    letterSpacing: -0.2,
    color: colors.ice,
  },
  habitLabelDone: {
    color: colors.textMuted,
  },
  habitStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  habitStatusText: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  habitStreak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  habitStreakText: {
    fontSize: 13,
    fontFamily: fonts.medium,
    color: colors.peach,
  },
  habitMark: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(238, 245, 252, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  habitMarkDone: {
    backgroundColor: colors.ice,
    borderColor: colors.ice,
  },
  /* Sheet styles */
  sheetBody: {
    marginBottom: 24,
  },
  sheetValue: {
    fontSize: 40,
    fontFamily: fonts.bold,
    letterSpacing: -1.2,
    color: colors.ice,
    fontVariant: ['tabular-nums'],
    marginBottom: 14,
  },
  slider: {
    width: '100%',
    height: 40,
    marginBottom: 12,
  },
  quickGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  quickGridItem: {
    flex: 1,
  },
  quickChip: {
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(238, 245, 252, 0.14)',
    backgroundColor: 'rgba(238, 245, 252, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  quickChipOn: {
    backgroundColor: colors.ice,
    borderColor: colors.ice,
  },
  quickChipText: {
    fontSize: 14,
    fontFamily: fonts.medium,
    color: colors.ice,
    fontVariant: ['tabular-nums'],
  },
  quickChipTextOn: {
    color: colors.night900,
  },
  chipPressed: {
    transform: [{ scale: 0.94 }],
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepperBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(238, 245, 252, 0.14)',
    backgroundColor: 'rgba(238, 245, 252, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnText: {
    fontSize: 26,
    fontFamily: fonts.medium,
    color: colors.ice,
    lineHeight: 28,
  },
  stepperValue: {
    marginBottom: 0,
  },
  stepperOf: {
    fontSize: 18,
    fontFamily: fonts.medium,
    color: colors.textMuted,
  },
  wakeValue: {
    marginBottom: 2,
  },
  wakeNote: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textMuted,
    marginBottom: 16,
  },
  wakeNoteOk: {
    color: colors.peach,
  },
  wakeTimesScroll: {
    marginHorizontal: -GUTTER,
    marginBottom: 18,
  },
  wakeTimesRow: {
    paddingHorizontal: GUTTER,
    paddingBottom: 12,
    gap: 8,
  },
  wakeChipWrap: {
    alignItems: 'center',
  },
  wakeChip: {
    height: 44,
    paddingHorizontal: 14,
  },
  wakeGoalDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.peach,
    marginTop: 5,
  },
  targetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  targetLabel: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textMuted,
  },
  targetAdjust: {
    flexDirection: 'row',
    gap: 6,
  },
  targetBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(238, 245, 252, 0.14)',
    backgroundColor: 'rgba(238, 245, 252, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  targetBtnText: {
    fontSize: 18,
    fontFamily: fonts.medium,
    color: colors.ice,
  },
  sheetActions: {
    gap: 6,
  },
  sheetSave: {
    height: 54,
    borderRadius: 999,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetSaveText: {
    fontSize: 16,
    fontFamily: fonts.bold,
    color: colors.night900,
  },
  sheetClear: {
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetClearText: {
    fontSize: 14,
    fontFamily: fonts.medium,
    color: colors.haze,
  },
  btnPressed: {
    transform: [{ scale: 0.98 }],
  },
  btnDisabled: {
    opacity: 0.38,
  },
  /* Library & Create */
  libraryScroll: {
    maxHeight: 360,
    marginBottom: 14,
  },
  libraryContent: {
    gap: 18,
    paddingBottom: 12,
  },
  libraryEmpty: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textMuted,
  },
  libraryGroup: {
    gap: 8,
  },
  libraryHeading: {
    fontSize: 11,
    fontFamily: fonts.medium,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: colors.haze,
  },
  libraryRow: {
    minHeight: 58,
  },
  libraryRowOn: {
    borderColor: 'rgba(238, 245, 252, 0.3)',
    backgroundColor: 'rgba(238, 245, 252, 0.07)',
  },
  libraryCreate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 18,
    borderRadius: 18,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(238, 245, 252, 0.24)',
  },
  libraryCreateIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(238, 245, 252, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  libraryCreateText: {
    fontSize: 15,
    fontFamily: fonts.medium,
    color: colors.ice,
  },
  createLabel: {
    marginBottom: 8,
    fontSize: 13,
    fontFamily: fonts.medium,
    color: colors.textMuted,
  },
  createInput: {
    marginBottom: 20,
    paddingTop: 8,
    paddingBottom: 10,
    borderBottomWidth: 1.5,
    borderBottomColor: colors.lineStrong,
    fontSize: 22,
    fontFamily: fonts.medium,
    color: colors.ice,
  },
  createKinds: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 18,
  },
  createKind: {
    flex: 1,
    gap: 3,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(238, 245, 252, 0.12)',
    backgroundColor: colors.cardBgLight,
  },
  createKindOn: {
    borderColor: colors.ice,
    backgroundColor: 'rgba(238, 245, 252, 0.1)',
  },
  createKindLabel: {
    fontSize: 15,
    fontFamily: fonts.medium,
    color: colors.ice,
  },
  createKindNote: {
    fontFamily: fonts.regular,
    fontSize: 11.5,
    lineHeight: 15,
    color: colors.textMuted,
  },
  createTargetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
  },
  stepperSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepperSmallBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: 'rgba(238, 245, 252, 0.14)',
    backgroundColor: 'rgba(238, 245, 252, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperSmallVal: {
    minWidth: 28,
    textAlign: 'center',
    fontSize: 22,
    fontFamily: fonts.medium,
    color: colors.ice,
    fontVariant: ['tabular-nums'],
  },
  createUnitInput: {
    flex: 1,
    marginBottom: 0,
    fontFamily: fonts.regular,
    fontSize: 17,
  },
  createPerDay: {
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.textMuted,
  },
})
