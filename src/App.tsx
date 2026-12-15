import { useFonts } from 'expo-font'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { PhoneFrame } from './components/PhoneFrame'
import { hasSeenIntro } from './lib/introState'
import { hydrateStorage } from './lib/storage'
import AppShell from './pages/AppShell'
import Intro from './pages/Intro'
import { colors } from './theme'

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    'Satoshi-Regular': require('../assets/fonts/Satoshi-Regular.ttf'),
    'Satoshi-Medium': require('../assets/fonts/Satoshi-Medium.ttf'),
    'Satoshi-Bold': require('../assets/fonts/Satoshi-Bold.ttf'),
    'Satoshi-Black': require('../assets/fonts/Satoshi-Black.ttf'),
    'CabinetGrotesk-Bold': require('../assets/fonts/CabinetGrotesk-Bold.ttf'),
    'CabinetGrotesk-Extrabold': require('../assets/fonts/CabinetGrotesk-Extrabold.ttf'),
    'LuxuriousScript-Regular': require('../assets/fonts/LuxuriousScript-Regular.ttf'),
  })
  const [storageReady, setStorageReady] = useState(false)
  const [onboarded, setOnboarded] = useState(false)

  useEffect(() => {
    hydrateStorage().then(() => {
      setOnboarded(hasSeenIntro())
      setStorageReady(true)
    })
  }, [])

  const ready = storageReady && (fontsLoaded || !!fontError)

  return (
    <PhoneFrame>
      <View style={styles.root}>
        <StatusBar style="light" />
        {ready && (
          onboarded ? (
            <AppShell />
          ) : (
            <Intro onComplete={() => setOnboarded(true)} />
          )
        )}
      </View>
    </PhoneFrame>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.night950,
  },
})
