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
import { nativeDriver } from '../lib/motion'
import { useStore } from '../lib/store'
import { colors, TAB_BAR_HEIGHT, fonts } from '../theme'
import Focus from './Focus'
import Progress from './Progress'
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

/**
 * The app after onboarding: three pages side by side. Swipe between them, or tap the tab bar,
 * which stays frosted at the bottom of the screen at all times.
 */
export default function AppShell() {
  const insets = useSafeAreaInsets()
  const { width, height: frameHeight } = useFrameDimensions()
  // Each page needs a fixed height so its own vertical ScrollView is bounded and can scroll.
  // Without it, pages inside the horizontal pager grow to their full content height.
  const [pageHeight, setPageHeight] = useState(frameHeight)
  const pagerRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const [tab, setTab] = useState(0)
  const focusRunning = !!useStore(activeStore)
  const scrollX = useRef(new Animated.Value(0)).current
  const dragging = useRef(false)
  const [rowWidth, setRowWidth] = useState(width - TAB_ROW_PADDING * 2)
  const tabWidth = rowWidth / TABS.length

  const goTo = (index: number) => {
    if (index !== tab) hapticSelection()
    setTab(index)
    pagerRef.current?.scrollTo({ x: index * width, animated: true })
  }

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    dragging.current = false
    const idx = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width))
    if (idx !== tab) {
      setTab(idx)
    }
  }

  // While the finger is on the pager, light up the tab it's closest to so the label and icon
  // flip at the halfway point, in step with the sliding pill.
  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
    useNativeDriver: nativeDriver,
    listener: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!dragging.current) return
      const idx = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width))
      setTab((t) => (t === idx ? t : idx))
    },
  })

  const pillX = scrollX.interpolate({
    inputRange: [0, Math.max(1, width) * (TABS.length - 1)],
    outputRange: [0, tabWidth * (TABS.length - 1)],
    extrapolate: 'clamp',
  })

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

      <Animated.ScrollView
        ref={pagerRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        onScrollBeginDrag={() => {
          dragging.current = true
        }}
        onMomentumScrollEnd={onMomentumEnd}
        scrollEventThrottle={16}
        bounces={false}
        style={styles.pager}
        onLayout={(e) => setPageHeight(e.nativeEvent.layout.height)}
      >
        <View style={{ width, height: pageHeight }}>
          <Today />
        </View>
        <View style={{ width, height: pageHeight }}>
          <Focus />
        </View>
        <View style={{ width, height: pageHeight }}>
          <Progress />
        </View>
      </Animated.ScrollView>

      {/* Frosted iOS bottom tab bar */}
      <View style={[styles.tabBarWrap, { height: tabBarTotalHeight, paddingBottom: insets.bottom }]}>
        <BlurView intensity={36} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={styles.tabBarOverlay} pointerEvents="none" />
        <View
          style={styles.tabBarRow}
          onLayout={(e) => setRowWidth(e.nativeEvent.layout.width - TAB_ROW_PADDING * 2)}
        >
          <Animated.View
            pointerEvents="none"
            style={[
              styles.tabPill,
              { width: tabWidth, transform: [{ translateX: pillX }] },
            ]}
          >
            <View style={styles.tabPillInner} />
          </Animated.View>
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

const TAB_ROW_PADDING = 12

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
    paddingHorizontal: TAB_ROW_PADDING,
  },
  tabPill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: TAB_ROW_PADDING,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPillInner: {
    width: 76,
    height: 48,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(238, 245, 252, 0.08)',
    backgroundColor: 'rgba(238, 245, 252, 0.07)',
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
})
