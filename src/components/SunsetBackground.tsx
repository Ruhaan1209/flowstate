import { LinearGradient } from 'expo-linear-gradient'
import { StyleSheet, View, type ViewStyle, type StyleProp } from 'react-native'
import { colors, sunsetGradientColors } from '../theme'

/**
 * The signature Flowstate background: deep navy night with a low ember sunset glow
 * dissolving smoothly across the full width of the bottom edge.
 */
export function SunsetBackground({
  glowIntensity = 1,
  style,
}: {
  glowIntensity?: number
  style?: StyleProp<ViewStyle>
}) {
  return (
    <View style={[StyleSheet.absoluteFill, styles.base, style]} pointerEvents="none">
      <LinearGradient
        colors={[...sunsetGradientColors]}
        locations={[0, 0.18, 0.33, 0.47, 0.6, 0.72, 0.83, 0.92, 1]}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={[
          'transparent',
          `rgba(98, 74, 84, ${(0.12 * glowIntensity).toFixed(3)})`,
          `rgba(160, 88, 58, ${(0.24 * glowIntensity).toFixed(3)})`,
          `rgba(196, 104, 46, ${(0.4 * glowIntensity).toFixed(3)})`,
        ]}
        locations={[0, 0.45, 0.78, 1]}
        style={styles.emberGlow}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.night950,
  },
  emberGlow: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '38%',
  },
})
