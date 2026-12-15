import { LinearGradient } from 'expo-linear-gradient'
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { FlameIcon } from '../components/Icons'
import { IPHONE_16_WIDTH, useFrameDimensions } from '../components/PhoneFrame'
import Postcard, { PostcardArt } from '../components/Postcard'
import RangeFocusCard from '../components/RangeFocusCard'
import { GENERAL_FOCUS, sessionsStore, type Session } from '../lib/focus'
import { hapticLight, hapticSelection } from '../lib/haptics'
import { skyName } from '../lib/sky'
import { useStore } from '../lib/store'
import { focusMinutes, focusStreak, shiftDays } from '../lib/tracker'
import { useHabits, useTracker } from '../lib/useTracker'
import { colors, fonts, GUTTER, TAB_BAR_HEIGHT } from '../theme'

const WEEKS = 53
const DAY_LABELS: (string | null)[] = [null, 'Mon', null, 'Wed', null, 'Fri', null]
const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

type Range = 'weekly' | 'monthly' | 'yearly'
const RANGES: { id: Range; label: string }[] = [
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
]

type Cell = {
  key: string
  date: Date
  outside: boolean
}

type DaySession = Session & { day: string }

const LEVEL_COLORS = [
  'rgba(238, 245, 252, 0.06)',
  'rgba(255, 152, 77, 0.25)',
  'rgba(255, 152, 77, 0.48)',
  'rgba(255, 152, 77, 0.74)',
  colors.peach,
] as const

const YEAR_CELL = 11
const YEAR_GAP = 3

function parseKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function buildYear(todayKey: string): {
  weeks: Cell[][]
  months: { col: number; label: string }[]
  startKey: string
} {
  const todayDow = parseKey(todayKey).getDay()
  const endOffset = 6 - todayDow
  const startKey = shiftDays(todayKey, endOffset - (WEEKS * 7 - 1))

  const weeks: Cell[][] = []
  const months: { col: number; label: string }[] = []
  let lastMonth = -1

  for (let w = 0; w < WEEKS; w++) {
    const col: Cell[] = []
    for (let dow = 0; dow < 7; dow++) {
      const key = shiftDays(startKey, w * 7 + dow)
      col.push({ key, date: parseKey(key), outside: key > todayKey })
    }

    const firstOfMonth = col.find((c) => !c.outside && c.date.getDate() === 1)
    if (firstOfMonth) {
      const monthIdx = firstOfMonth.date.getMonth()
      if (monthIdx !== lastMonth) {
        const prev = months[months.length - 1]
        if (!prev || w - prev.col >= 3) {
          months.push({
            col: w,
            label: firstOfMonth.date.toLocaleDateString(undefined, { month: 'short' }),
          })
        }
        lastMonth = monthIdx
      }
    } else if (w === 0) {
      lastMonth = col[0].date.getMonth()
      months.push({
        col: 0,
        label: col[0].date.toLocaleDateString(undefined, { month: 'short' }),
      })
    }

    weeks.push(col)
  }

  return { weeks, months, startKey }
}

function buildMonth(todayKey: string): {
  rows: Cell[][]
  startKey: string
  startDate: Date
  endDate: Date
} {
  const startKey = shiftDays(todayKey, -29)
  const startDate = parseKey(startKey)
  const endDate = parseKey(todayKey)

  const gridStartKey = shiftDays(startKey, -startDate.getDay())
  const gridEndKey = shiftDays(todayKey, 6 - endDate.getDay())

  const cells: Cell[] = []
  let cursor = gridStartKey
  while (cursor <= gridEndKey) {
    cells.push({
      key: cursor,
      date: parseKey(cursor),
      outside: cursor < startKey || cursor > todayKey,
    })
    cursor = shiftDays(cursor, 1)
  }

  const rows: Cell[][] = []
  for (let i = 0; i < cells.length; i += 7) {
    rows.push(cells.slice(i, i + 7))
  }

  return { rows, startKey, startDate, endDate }
}

function buildWeek(todayKey: string): {
  cells: Cell[]
  startKey: string
  startDate: Date
  endDate: Date
} {
  const endDate = parseKey(todayKey)
  const sundayKey = shiftDays(todayKey, -endDate.getDay())
  const startDate = parseKey(sundayKey)

  const cells: Cell[] = []
  for (let i = 0; i < 7; i++) {
    const key = shiftDays(sundayKey, i)
    cells.push({
      key,
      date: parseKey(key),
      outside: key > todayKey,
    })
  }

  return { cells, startKey: sundayKey, startDate, endDate }
}

function levelFor(minutes: number, goal: number): 0 | 1 | 2 | 3 | 4 {
  if (minutes <= 0) return 0
  const ratio = minutes / Math.max(1, goal)
  if (ratio < 0.5) return 1
  if (ratio < 1) return 2
  if (ratio < 1.5) return 3
  return 4
}

function formatSpan(start: Date, end: Date): string {
  const fmt = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  return start.getTime() === end.getTime() ? fmt(end) : `${fmt(start)} – ${fmt(end)}`
}

function emptyHeading(range: Range): string {
  if (range === 'weekly') return 'No postcards this week yet'
  if (range === 'monthly') return 'No postcards this month yet'
  return 'No postcards yet'
}

function periodLabel(range: Range): string {
  if (range === 'weekly') return 'this week'
  if (range === 'monthly') return 'this month'
  return 'this year'
}

export default function Progress() {
  const insets = useSafeAreaInsets()
  const { width, isFramed } = useFrameDimensions()
  const { log, today } = useTracker()
  const { goal, lookup, timed } = useHabits()
  const allSessions = useStore(sessionsStore)
  const [range, setRange] = useState<Range>('yearly')
  const [inspected, setInspected] = useState<DaySession | null>(null)
  const yearScrollRef = useRef<ComponentRef<typeof ScrollView>>(null)

  const year = useMemo(() => buildYear(today), [today])
  const month = useMemo(() => buildMonth(today), [today])
  const week = useMemo(() => buildWeek(today), [today])

  const labelOf = (id: string) =>
    id === GENERAL_FOCUS ? 'General focus' : (lookup[id]?.label ?? 'Focus')
  const startKey =
    range === 'weekly' ? week.startKey : range === 'monthly' ? month.startKey : year.startKey
  const streak = focusStreak(log, goal, today)

  const postcards = useMemo<DaySession[]>(() => {
    const items: DaySession[] = []
    for (const [day, list] of Object.entries(allSessions)) {
      if (day < startKey || day > today) continue
      for (const s of list) items.push({ ...s, day })
    }
    items.sort((a, b) => b.startedAt - a.startedAt)
    return items
  }, [allSessions, startKey, today])

  useEffect(() => {
    if (range !== 'yearly') return
    const id = setTimeout(() => {
      yearScrollRef.current?.scrollToEnd({ animated: false })
    }, 40)
    return () => clearTimeout(id)
  }, [today, range])

  const cardWidth = Math.min(width * 0.62, 236)

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[
        styles.container,
        {
          paddingTop: Math.max(14, insets.top) + 24,
          paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 28,
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Progress</Text>
          <Text style={styles.sub}>Take a look at your stats</Text>
        </View>
        <View style={[styles.streakChip, streak === 0 && styles.streakChipCold]}>
          <FlameIcon size={16} color={streak > 0 ? colors.peach : colors.textFaint} />
          <Text style={[styles.streakText, streak === 0 && styles.streakTextCold]}>{streak}</Text>
        </View>
      </View>

      {/* Range selector */}
      <View style={styles.ranges}>
        {RANGES.map((r) => {
          const on = range === r.id
          return (
            <Pressable
              key={r.id}
              onPress={() => {
                hapticSelection()
                setRange(r.id)
              }}
              style={styles.rangeBtn}
            >
              <Text style={[styles.rangeText, on && styles.rangeTextOn]}>{r.label}</Text>
            </Pressable>
          )
        })}
      </View>

      {/* Activity grid card */}
      <View style={styles.gridCard}>
        <View style={styles.gridStage}>
          {range === 'yearly' && (
            <ScrollView
              ref={yearScrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.yearInner}
            >
              <View>
                {/* Month labels */}
                <View style={styles.yearMonths}>
                  {year.months.map((m) => (
                    <Text
                      key={`${m.col}-${m.label}`}
                      style={[
                        styles.yearMonthLabel,
                        { left: 26 + m.col * (YEAR_CELL + YEAR_GAP) },
                      ]}
                    >
                      {m.label}
                    </Text>
                  ))}
                </View>

                <View style={styles.yearBody}>
                  {/* Day labels */}
                  <View style={styles.yearDays}>
                    {DAY_LABELS.map((label, i) => (
                      <Text key={i} style={styles.yearDayLabel}>
                        {label ?? ''}
                      </Text>
                    ))}
                  </View>

                  {/* 53 week columns */}
                  <View style={styles.yearCols}>
                    {year.weeks.map((col, w) => (
                      <View key={w} style={styles.yearCol}>
                        {col.map((cell) => {
                          if (cell.outside) {
                            return <View key={cell.key} style={[styles.yearCell, styles.cellFuture]} />
                          }
                          const minutes = focusMinutes(log[cell.key])
                          const level = levelFor(minutes, goal)
                          return (
                            <View
                              key={cell.key}
                              style={[
                                styles.yearCell,
                                { backgroundColor: LEVEL_COLORS[level] },
                                cell.key === today && styles.cellToday,
                              ]}
                            />
                          )
                        })}
                      </View>
                    ))}
                  </View>
                </View>
              </View>
            </ScrollView>
          )}

          {range === 'monthly' && (
            <View style={styles.calWrap}>
              <View style={styles.weekdaysRow}>
                {WEEKDAY_SHORT.map((d) => (
                  <Text key={d} style={styles.weekdayLabel}>
                    {d[0]}
                  </Text>
                ))}
              </View>
              <View style={styles.monthRows}>
                {month.rows.map((row, ri) => (
                  <View key={ri} style={styles.calRow}>
                    {row.map((cell) => {
                      if (cell.outside) {
                        return <View key={cell.key} style={[styles.monthTile, styles.tileOutside]} />
                      }
                      const minutes = focusMinutes(log[cell.key])
                      const level = levelFor(minutes, goal)
                      return (
                        <View
                          key={cell.key}
                          style={[
                            styles.monthTile,
                            { backgroundColor: LEVEL_COLORS[level] },
                            cell.key === today && styles.tileToday,
                          ]}
                        />
                      )
                    })}
                  </View>
                ))}
              </View>
            </View>
          )}

          {range === 'weekly' && (
            <View style={styles.calWrap}>
              <View style={styles.weekdaysRow}>
                {WEEKDAY_SHORT.map((d) => (
                  <Text key={d} style={styles.weekdayLabel}>
                    {d}
                  </Text>
                ))}
              </View>
              <View style={styles.calRow}>
                {week.cells.map((cell) => {
                  if (cell.outside) {
                    return <View key={cell.key} style={[styles.weekTile, styles.tileUpcoming]} />
                  }
                  const minutes = focusMinutes(log[cell.key])
                  const level = levelFor(minutes, goal)
                  return (
                    <View
                      key={cell.key}
                      style={[
                        styles.weekTile,
                        { backgroundColor: LEVEL_COLORS[level] },
                        cell.key === today && styles.tileToday,
                      ]}
                    />
                  )
                })}
              </View>
            </View>
          )}
        </View>

        <View style={styles.gridFooter}>
          <Text style={styles.gridSpan}>
            {range === 'weekly'
              ? formatSpan(week.startDate, week.endDate)
              : range === 'monthly'
                ? formatSpan(month.startDate, month.endDate)
                : ''}
          </Text>
          <View style={styles.legend}>
            <Text style={styles.legendText}>Less</Text>
            {LEVEL_COLORS.map((bg, i) => (
              <View key={i} style={[styles.legendCell, { backgroundColor: bg }]} />
            ))}
            <Text style={styles.legendText}>More</Text>
          </View>
        </View>
      </View>

      {/* Interactive range focus breakdown ring */}
      <RangeFocusCard
        timed={timed}
        log={log}
        startKey={startKey}
        endKey={today}
        periodLabel={periodLabel(range)}
      />

      {/* Sunset postcards strip */}
      <View style={styles.postcardsSection}>
        <View style={styles.postcardsHead}>
          <Text style={styles.postcardsTitle}>Postcards</Text>
          {postcards.length > 0 && (
            <Text style={styles.postcardsCount}>
              {postcards.length} {postcards.length === 1 ? 'sky' : 'skies'}
            </Text>
          )}
        </View>

        {postcards.length > 0 ? (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.postcardsStrip}
              style={styles.postcardsScroll}
            >
              {postcards.map((s) => (
                <Pressable
                  key={s.startedAt}
                  onPress={() => {
                    hapticLight()
                    setInspected(s)
                  }}
                  style={({ pressed }) => [styles.postcardThumb, pressed && styles.thumbPressed]}
                >
                  <PostcardArt
                    minutes={s.minutes}
                    habitLabel={labelOf(s.habitId)}
                    startedAt={s.startedAt}
                  />
                </Pressable>
              ))}
            </ScrollView>
            {postcards.length > 3 && <Text style={styles.swipeHint}>Swipe to view all</Text>}
          </>
        ) : (
          <View style={styles.emptyCard}>
            <LinearGradient
              colors={['#1d2846', '#4a3f68', '#a9587a', '#e07a4a', '#1a1a30']}
              locations={[0, 0.32, 0.58, 0.75, 1]}
              style={styles.emptySwatch}
            />
            <View style={styles.emptyTextCol}>
              <Text style={styles.emptyTitle}>{emptyHeading(range)}</Text>
              <Text style={styles.emptySub}>Finish a Focus session to collect a sunset.</Text>
            </View>
          </View>
        )}
      </View>

      {/* Postcard inspector modal */}
      <Modal
        visible={!!inspected}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setInspected(null)}
      >
        <View style={styles.modalRoot}>
          <Pressable
            style={styles.modalScrim}
            accessibilityRole="button"
            accessibilityLabel="Close postcard"
            onPress={() => setInspected(null)}
          />
          {inspected && (
            <View style={[styles.modalBody, isFramed && { width: IPHONE_16_WIDTH }]}>
              <Postcard
                minutes={inspected.minutes}
                habitLabel={labelOf(inspected.habitId)}
                startedAt={inspected.startedAt}
                dayFocus={focusMinutes(log[inspected.day])}
                goal={goal}
                reveal
                width={cardWidth}
              />
              <Text style={styles.modalHint}>
                {skyName(inspected.minutes)}{' '}
                <Text style={styles.modalHintFaint}>· tap to flip</Text>
              </Text>
              <Pressable
                onPress={() => {
                  hapticLight()
                  setInspected(null)
                }}
                style={styles.modalClose}
              >
                <Text style={styles.modalCloseText}>Close</Text>
              </Pressable>
            </View>
          )}
        </View>
      </Modal>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    paddingHorizontal: GUTTER,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 16,
    marginBottom: 18,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 36,
    letterSpacing: -0.4,
    lineHeight: 38,
    color: colors.ice,
    marginBottom: 6,
  },
  sub: {
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.textMuted,
  },
  streakChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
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
  streakText: {
    fontFamily: fonts.bold,
    fontSize: 15,
    color: colors.peach,
    fontVariant: ['tabular-nums'],
  },
  streakTextCold: {
    color: colors.textFaint,
  },
  /* Range switcher */
  ranges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    marginBottom: 12,
  },
  rangeBtn: {
    paddingVertical: 4,
  },
  rangeText: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.textFaint,
  },
  rangeTextOn: {
    fontFamily: fonts.bold,
    color: colors.ice,
  },
  /* Activity grid card */
  gridCard: {
    padding: 16,
    marginBottom: 18,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.cardBg,
  },
  gridStage: {
    minHeight: 118,
    justifyContent: 'center',
  },
  yearInner: {
    paddingRight: 4,
  },
  yearMonths: {
    position: 'relative',
    height: 16,
    marginBottom: 4,
  },
  yearMonthLabel: {
    position: 'absolute',
    top: 0,
    fontFamily: fonts.medium,
    fontSize: 10.5,
    color: colors.textFaint,
  },
  yearBody: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  yearDays: {
    width: 26,
    gap: YEAR_GAP,
  },
  yearDayLabel: {
    height: YEAR_CELL,
    lineHeight: YEAR_CELL,
    fontFamily: fonts.medium,
    fontSize: 9.5,
    color: colors.textFaint,
  },
  yearCols: {
    flexDirection: 'row',
    gap: YEAR_GAP,
  },
  yearCol: {
    gap: YEAR_GAP,
  },
  yearCell: {
    width: YEAR_CELL,
    height: YEAR_CELL,
    borderRadius: 2.5,
  },
  cellFuture: {
    backgroundColor: 'transparent',
  },
  cellToday: {
    borderWidth: 1,
    borderColor: colors.ice,
  },
  /* Monthly & Weekly calendar grids */
  calWrap: {
    gap: 8,
  },
  weekdaysRow: {
    flexDirection: 'row',
    gap: 6,
  },
  weekdayLabel: {
    flex: 1,
    textAlign: 'center',
    fontFamily: fonts.medium,
    fontSize: 11,
    color: colors.textFaint,
  },
  monthRows: {
    gap: 6,
  },
  calRow: {
    flexDirection: 'row',
    gap: 6,
  },
  monthTile: {
    flex: 1,
    height: 24,
    borderRadius: 6,
  },
  weekTile: {
    flex: 1,
    height: 44,
    borderRadius: 10,
  },
  tileOutside: {
    backgroundColor: 'transparent',
  },
  tileUpcoming: {
    backgroundColor: 'rgba(238, 245, 252, 0.03)',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(238, 245, 252, 0.1)',
  },
  tileToday: {
    borderWidth: 1.5,
    borderColor: colors.ice,
  },
  gridFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  gridSpan: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.textMuted,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendText: {
    fontFamily: fonts.regular,
    fontSize: 11,
    color: colors.textFaint,
    marginHorizontal: 2,
  },
  legendCell: {
    width: 10,
    height: 10,
    borderRadius: 2.5,
  },
  /* Postcards strip */
  postcardsSection: {
    marginTop: 2,
  },
  postcardsHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  postcardsTitle: {
    fontFamily: fonts.headline,
    fontSize: 20,
    letterSpacing: -0.2,
    color: colors.ice,
  },
  postcardsCount: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textMuted,
  },
  postcardsScroll: {
    marginHorizontal: -GUTTER,
  },
  postcardsStrip: {
    paddingHorizontal: GUTTER,
    gap: 10,
  },
  postcardThumb: {
    width: 108,
    height: 140,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(238, 245, 252, 0.1)',
  },
  thumbPressed: {
    transform: [{ scale: 0.96 }],
  },
  swipeHint: {
    marginTop: 10,
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textFaint,
    textAlign: 'center',
  },
  emptyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.cardBgLight,
  },
  emptySwatch: {
    width: 42,
    height: 54,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: 'rgba(238, 245, 252, 0.12)',
  },
  emptyTextCol: {
    flex: 1,
    gap: 3,
  },
  emptyTitle: {
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.ice,
  },
  emptySub: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
  },
  /* Postcard inspector modal */
  modalRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(4, 7, 14, 0.78)',
  },
  modalBody: {
    alignItems: 'center',
    paddingHorizontal: GUTTER,
  },
  modalHint: {
    marginTop: 16,
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.ice,
  },
  modalHintFaint: {
    fontFamily: fonts.regular,
    color: colors.textFaint,
  },
  modalClose: {
    marginTop: 18,
    paddingVertical: 10,
    paddingHorizontal: 28,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: 'rgba(238, 245, 252, 0.08)',
  },
  modalCloseText: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.ice,
  },
})
