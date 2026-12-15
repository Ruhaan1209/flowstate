import { BlurView } from 'expo-blur'
import { useEffect, useRef, useState, type ComponentRef } from 'react'
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ProgressGridIcon, SunHorizonIcon, TimerIcon } from '../components/Icons'
import { useFrameDimensions } from '../components/PhoneFrame'
import { SunsetBackground } from '../components/SunsetBackground'
import { activeStore } from '../lib/focus'
import { hapticSelection } from '../lib/haptics'
import { useStore } from '../lib/store'
import { colors, GUTTER, TAB_BAR_HEIGHT, fonts } from '../theme'
import Focus from './Focus'
import Today from './Today'

const TABS = [
  { id: 'today', label: 'Today' },
  { id: 'focus', label: 'Focus' },
  { id: 'progress', label: 'Progress' },
] as const

function RunningDot() {
  const pulse = useRef(new Animated.Value(1)).current

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.45, duration: 1200, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 1200, useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [pulse])

  return <Animated.View style={[styles.runningDot, { opacity: pulse }]} />
}

function ComingSoon({ title, text }: { title: string; text: string }) {
  const insets = useSafeAreaInsets()
  return (
    <View style={[styles.soon, { paddingBottom: TAB_BAR_HEIGHT + insets.bottom }]}>
      <Text style={styles.soonTitle}>{title}</Text>
      <Text style={styles.soonText}>{text}</Text>
    </View>
  )
}

/**
 * The app after onboarding: three pages side by side. Swipe between them, or tap the tab bar,
 * which stays frosted at the bottom of the screen at all times.
 */
export default function AppShell() {
  const insets = useSafeAreaInsets()
  const { width } = useFrameDimensions()
  const pagerRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const [tab, setTab] = useState(0)
  const focusRunning = !!useStore(activeStore)

  const goTo = (index: number) => {
    if (index !== tab) hapticSelection()
    setTab(index)
    pagerRef.current?.scrollTo({ x: index * width, animated: true })
  }

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width))
    if (idx !== tab) {
      setTab(idx)
    }
  }

  const renderIcon = (id: (typeof TABS)[number]['id'], active: boolean) => {
    const color = active ? colors.ice : 'rgba(169, 188, 207, 0.6)'
    switch (id) {
      case 'today':
        return <SunHorizonIcon size={22} color={color} />
      case 'focus':
        return <TimerIcon size={22} color={color} />
      case 'progress':
        return <ProgressGridIcon size={22} color={color} />
    }
  }

  const tabBarTotalHeight = TAB_BAR_HEIGHT + insets.bottom

  return (
    <View style={styles.root}>
      <SunsetBackground glowIntensity={0.85} />

      <ScrollView
        ref={pagerRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumEnd}
        scrollEventThrottle={16}
        bounces={false}
        style={styles.pager}
      >
        <View style={{ width }}>
          <Today />
        </View>
        <View style={{ width }}>
          <Focus />
        </View>
        <View style={{ width }}>
          <ComingSoon
            title="Progress"
            text="Your year at a glance, and where your time is going."
          />
        </View>
      </ScrollView>

      {/* Frosted iOS bottom tab bar */}
      <View style={[styles.tabBarWrap, { height: tabBarTotalHeight, paddingBottom: insets.bottom }]}>
        <BlurView intensity={36} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={styles.tabBarOverlay} pointerEvents="none" />
        <View style={styles.tabBarRow}>
          {TABS.map((t, i) => {
            const active = tab === i
            return (
              <Pressable
                key={t.id}
                onPress={() => goTo(i)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={({ pressed }) => [styles.tab, pressed && styles.tabPressed]}
              >
                <View style={styles.tabIconWrap}>
                  {renderIcon(t.id, active)}
                  {t.id === 'focus' && focusRunning && <RunningDot />}
                </View>
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{t.label}</Text>
              </Pressable>
            )
          })}
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.night950,
  },
  pager: {
    flex: 1,
  },
  tabBarWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    overflow: 'hidden',
  },
  tabBarOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(7, 10, 18, 0.58)',
  },
  tabBarRow: {
    flex: 1,
    flexDirection: 'row',
    paddingHorizontal: 12,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  tabPressed: {
    transform: [{ scale: 0.94 }],
  },
  tabIconWrap: {
    position: 'relative',
  },
  runningDot: {
    position: 'absolute',
    top: -1,
    right: -3,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: colors.ember,
    borderWidth: 1.5,
    borderColor: 'rgba(7, 10, 18, 0.9)',
  },
  tabLabel: {
    fontSize: 11,
    fontFamily: fonts.medium,
    letterSpacing: 0.2,
    color: 'rgba(169, 188, 207, 0.6)',
  },
  tabLabelActive: {
    color: colors.ice,
  },
  soon: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: GUTTER,
  },
  soonTitle: {
    marginBottom: 12,
    fontSize: 40,
    fontFamily: fonts.black,
    letterSpacing: -1.5,
    lineHeight: 42,
    color: colors.ice,
  },
  soonText: {
    maxWidth: 300,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.textMuted,
  },
})
