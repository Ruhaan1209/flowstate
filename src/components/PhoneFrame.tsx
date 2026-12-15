import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { SafeAreaProvider, SafeAreaInsetsContext } from 'react-native-safe-area-context'
import Svg, { Path, Rect } from 'react-native-svg'
import { colors } from '../theme'

export const IPHONE_16_WIDTH = 393
export const IPHONE_16_HEIGHT = 852
const IPHONE_16_INSETS = { top: 59, bottom: 34, left: 0, right: 0 }

type FrameInfo = {
  isFramed: boolean
  width: number
  height: number
}

const FrameContext = createContext<FrameInfo | null>(null)

export function useFrameDimensions(): FrameInfo {
  const ctx = useContext(FrameContext)
  const win = useWindowDimensions()
  if (ctx) return ctx
  return { isFramed: false, width: win.width, height: win.height }
}

function formatStatusTime(d: Date) {
  const h = d.getHours() % 12 || 12
  const m = String(d.getMinutes()).padStart(2, '0')
  return `${h}:${m}`
}

function StatusIcons() {
  return (
    <View style={styles.statusRight}>
      {/* Cellular bars */}
      <Svg width={17} height={11} viewBox="0 0 17 11">
        <Rect x={0} y={7.5} width={3} height={3.5} rx={0.8} fill="#fff" />
        <Rect x={4.5} y={5.5} width={3} height={5.5} rx={0.8} fill="#fff" />
        <Rect x={9} y={3} width={3} height={8} rx={0.8} fill="#fff" />
        <Rect x={13.5} y={0.5} width={3} height={10.5} rx={0.8} fill="#fff" />
      </Svg>
      {/* Wi-Fi */}
      <Svg width={15} height={11} viewBox="0 0 16 12">
        <Path
          d="M8 9.6a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Zm-3.1-2.1a4.5 4.5 0 0 1 6.2 0 .75.75 0 0 1-1.06 1.06 3 3 0 0 0-4.08 0 .75.75 0 1 1-1.06-1.06Zm-2.5-2.5a8 8 0 0 1 11.2 0 .75.75 0 0 1-1.06 1.06 6.5 6.5 0 0 0-9.08 0A.75.75 0 0 1 2.4 5ZM.2 2.5a11.3 11.3 0 0 1 15.6 0 .75.75 0 0 1-1.06 1.06 9.8 9.8 0 0 0-13.48 0A.75.75 0 0 1 .2 2.5Z"
          fill="#fff"
        />
      </Svg>
      {/* Battery */}
      <Svg width={25} height={12} viewBox="0 0 25 12">
        <Rect x={0.5} y={0.5} width={21} height={11} rx={3} stroke="rgba(255,255,255,0.45)" strokeWidth={1} fill="none" />
        <Rect x={2} y={2} width={18} height={8} rx={1.6} fill="#fff" />
        <Path d="M23 4v4a1.5 1.5 0 0 0 0-4Z" fill="rgba(255,255,255,0.5)" />
      </Svg>
    </View>
  )
}

/**
 * On desktop web, wraps the app in a pixel-accurate iPhone 16 frame (393 × 852 pt)
 * with Dynamic Island, status bar, home indicator, and exact iPhone 16 safe-area insets.
 * On native iOS/Android and mobile web browsers, renders full-screen with real device insets.
 */
export function PhoneFrame({ children }: { children: ReactNode }) {
  const win = useWindowDimensions()
  const [time, setTime] = useState(() => formatStatusTime(new Date()))

  const isDesktopWeb = Platform.OS === 'web' && win.width > 500

  useEffect(() => {
    if (!isDesktopWeb) return
    const id = setInterval(() => setTime(formatStatusTime(new Date())), 30_000)
    return () => clearInterval(id)
  }, [isDesktopWeb])

  if (!isDesktopWeb) {
    return (
      <SafeAreaProvider>
        <FrameContext.Provider value={{ isFramed: false, width: win.width, height: win.height }}>
          {children}
        </FrameContext.Provider>
      </SafeAreaProvider>
    )
  }

  // Fit comfortably inside any browser/panel height without clipping
  const padY = 36
  const padX = 28
  const bezelPad = 12
  const outerW = IPHONE_16_WIDTH + bezelPad * 2
  const outerH = IPHONE_16_HEIGHT + bezelPad * 2
  const scale = Math.min(1, (win.height - padY) / outerH, (win.width - padX) / outerW)

  return (
    <View style={styles.backdrop}>
      <View
        style={[
          styles.deviceShell,
          {
            width: outerW,
            height: outerH,
            transform: [{ scale }],
          },
        ]}
      >
        <View style={styles.screen}>
          <SafeAreaProvider
            initialMetrics={{
              frame: { x: 0, y: 0, width: IPHONE_16_WIDTH, height: IPHONE_16_HEIGHT },
              insets: IPHONE_16_INSETS,
            }}
          >
            <SafeAreaInsetsContext.Provider value={IPHONE_16_INSETS}>
              <FrameContext.Provider
                value={{ isFramed: true, width: IPHONE_16_WIDTH, height: IPHONE_16_HEIGHT }}
              >
                {children}
              </FrameContext.Provider>
            </SafeAreaInsetsContext.Provider>
          </SafeAreaProvider>

          {/* iPhone 16 Status Bar + Dynamic Island overlay */}
          <View style={styles.statusBar} pointerEvents="none">
            <Text style={styles.statusTime}>{time}</Text>
            <View style={styles.dynamicIsland} />
            <StatusIcons />
          </View>

          {/* iOS Home Indicator */}
          <View style={styles.homeIndicatorWrap} pointerEvents="none">
            <View style={styles.homeIndicator} />
          </View>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#03050a',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  deviceShell: {
    padding: 12,
    borderRadius: 62,
    backgroundColor: '#151820',
    borderWidth: 2,
    borderColor: '#2c313f',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 28 },
    shadowOpacity: 0.75,
    shadowRadius: 60,
  },
  screen: {
    flex: 1,
    width: IPHONE_16_WIDTH,
    height: IPHONE_16_HEIGHT,
    borderRadius: 50,
    overflow: 'hidden',
    backgroundColor: colors.night950,
  },
  statusBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 54,
    paddingHorizontal: 26,
    paddingTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 50,
  },
  statusTime: {
    width: 64,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
    color: '#ffffff',
    fontVariant: ['tabular-nums'],
  },
  dynamicIsland: {
    width: 122,
    height: 35,
    borderRadius: 20,
    backgroundColor: '#000000',
    marginTop: -2,
  },
  statusRight: {
    width: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 5,
  },
  homeIndicatorWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 8,
    alignItems: 'center',
    zIndex: 50,
  },
  homeIndicator: {
    width: 134,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
  },
})
