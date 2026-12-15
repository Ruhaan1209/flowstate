import { LinearGradient } from 'expo-linear-gradient'
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react'
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { duration, easing, nativeDriver, spring, useReducedMotion } from '../lib/motion'
import { colors, GUTTER, fonts } from '../theme'
import { IPHONE_16_WIDTH, useFrameDimensions } from './PhoneFrame'

export type BottomSheetHandle = {
  /** Slides the sheet away, then calls `onClose`. */
  dismiss: () => void
}

/**
 * Native iOS-style bottom sheet with scrim, drag grip, keyboard avoidance,
 * and safe-area bottom inset. The scrim fades while the sheet springs up from below, and
 * closing plays the same motion in reverse before `onClose` fires.
 */
export function BottomSheet({
  visible,
  title,
  onClose,
  children,
  ref,
}: {
  visible: boolean
  title: string
  onClose: () => void
  children: ReactNode
  ref?: Ref<BottomSheetHandle>
}) {
  const insets = useSafeAreaInsets()
  const { isFramed, height } = useFrameDimensions()
  const reduced = useReducedMotion()
  const scrim = useRef(new Animated.Value(0)).current
  const offset = useRef(new Animated.Value(height)).current
  const [sheetHeight, setSheetHeight] = useState(height)
  const closing = useRef(false)

  useEffect(() => {
    if (!visible) return
    closing.current = false
    scrim.setValue(0)
    offset.setValue(reduced ? 24 : height)
    Animated.parallel([
      Animated.timing(scrim, {
        toValue: 1,
        duration: duration.base,
        easing: easing.out,
        useNativeDriver: nativeDriver,
      }),
      Animated.spring(offset, { toValue: 0, ...spring.sheet, useNativeDriver: nativeDriver }),
    ]).start()
  }, [visible, reduced, height, scrim, offset])

  const dismiss = useCallback(() => {
    if (closing.current) return
    closing.current = true
    Animated.parallel([
      Animated.timing(scrim, {
        toValue: 0,
        duration: duration.base,
        easing: easing.in,
        useNativeDriver: nativeDriver,
      }),
      Animated.timing(offset, {
        toValue: reduced ? 24 : sheetHeight + 40,
        duration: duration.base,
        easing: easing.in,
        useNativeDriver: nativeDriver,
      }),
    ]).start(() => onClose())
  }, [scrim, offset, reduced, sheetHeight, onClose])

  useImperativeHandle(ref, () => ({ dismiss }), [dismiss])

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={dismiss}
    >
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Animated.View style={[styles.scrim, { opacity: scrim }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityRole="button"
            accessibilityLabel="Close sheet"
            onPress={dismiss}
          />
        </Animated.View>
        <Animated.View
          onLayout={(e) => setSheetHeight(e.nativeEvent.layout.height)}
          style={[
            styles.sheet,
            isFramed && styles.sheetFramed,
            { paddingBottom: Math.max(26, insets.bottom + 16) },
            { opacity: reduced ? scrim : 1, transform: [{ translateY: offset }] },
          ]}
        >
          <LinearGradient
            colors={[colors.sheetTop, colors.sheetBottom]}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={['transparent', 'rgba(196, 104, 46, 0.16)']}
            locations={[0.35, 1]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          <View style={styles.grip} />
          <Text style={styles.title}>{title}</Text>
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(4, 7, 14, 0.62)',
  },
  sheet: {
    overflow: 'hidden',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderTopColor: colors.lineStrong,
    paddingTop: 12,
    paddingHorizontal: GUTTER,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -12 },
    shadowOpacity: 0.5,
    shadowRadius: 24,
    elevation: 20,
  },
  sheetFramed: {
    width: IPHONE_16_WIDTH,
    alignSelf: 'center',
  },
  grip: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 4,
    backgroundColor: 'rgba(238, 245, 252, 0.22)',
    marginBottom: 18,
  },
  title: {
    fontSize: 24,
    fontFamily: fonts.headline,
    letterSpacing: -0.3,
    lineHeight: 28,
    color: colors.ice,
    marginBottom: 20,
  },
})
