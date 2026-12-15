import { LinearGradient } from 'expo-linear-gradient'
import { type ReactNode } from 'react'
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, GUTTER, fonts } from '../theme'
import { IPHONE_16_WIDTH, useFrameDimensions } from './PhoneFrame'

/**
 * Native iOS-style bottom sheet with scrim, drag grip, keyboard avoidance,
 * and safe-area bottom inset.
 */
export function BottomSheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const insets = useSafeAreaInsets()
  const { isFramed } = useFrameDimensions()

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable
          style={styles.scrim}
          accessibilityRole="button"
          accessibilityLabel="Close sheet"
          onPress={onClose}
        />
        <View
          style={[
            styles.sheet,
            isFramed && styles.sheetFramed,
            { paddingBottom: Math.max(26, insets.bottom + 16) },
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
        </View>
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
    fontFamily: fonts.bold,
    letterSpacing: -0.6,
    lineHeight: 28,
    color: colors.ice,
    marginBottom: 20,
  },
})
