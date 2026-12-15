import * as Haptics from 'expo-haptics'
import { Platform } from 'react-native'

export function hapticSelection() {
  if (Platform.OS === 'web') return
  Haptics.selectionAsync().catch(() => {})
}

export function hapticLight() {
  if (Platform.OS === 'web') return
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
}

export function hapticMedium() {
  if (Platform.OS === 'web') return
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
}

export function hapticSuccess() {
  if (Platform.OS === 'web') return
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
}
