import { Image, StyleSheet, type ImageStyle, type StyleProp } from 'react-native'
import { colors } from '../theme'

const wordmarkAsset = require('../../assets/brand/flowstate-wordmark.png') as number

/** The Flowstate logo — the founder's wordmark artwork, tinted solid ice-white. */
export function Wordmark({ width = 120, style }: { width?: number; style?: StyleProp<ImageStyle> }) {
  return (
    <Image
      source={wordmarkAsset}
      accessibilityLabel="Flowstate"
      resizeMode="contain"
      style={[styles.wordmark, { width, height: (width * 376) / 1900 }, style]}
    />
  )
}

const styles = StyleSheet.create({
  wordmark: {
    tintColor: colors.ice,
  },
})
