import AsyncStorage from '@react-native-async-storage/async-storage'
import { Platform } from 'react-native'

/**
 * In-memory synchronous cache backed by AsyncStorage (iOS & Android) or localStorage (Web).
 * Call `hydrateStorage()` once at app startup before rendering screens so all stores
 * can read synchronously while persisting natively across app launches.
 */
const PREFIX = 'flowstate.'
const cache = new Map<string, string>()

export async function hydrateStorage(): Promise<void> {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search)
    if (params.has('reset')) {
      await resetAllStorage()
      params.delete('reset')
      const qs = params.toString()
      window.history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : ''))
      return
    }
    if (params.has('fresh')) {
      const { seedFreshAccount } = await import('./demoSeed')
      await seedFreshAccount()
      params.delete('fresh')
      const qs = params.toString()
      window.history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : ''))
      return
    }
    if (params.has('demo')) {
      const { seedDemoYear } = await import('./demoSeed')
      await seedDemoYear()
      params.delete('demo')
      const qs = params.toString()
      window.history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : ''))
      return
    }
  }

  try {
    const keys = await AsyncStorage.getAllKeys()
    const ours = keys.filter((k) => k.startsWith(PREFIX))
    if (ours.length === 0) return
    const entries = await AsyncStorage.multiGet(ours)
    for (const [k, v] of entries) {
      if (v != null) cache.set(k, v)
    }
  } catch {
    /* storage unavailable — app runs in memory for this session */
  }
}

export async function resetAllStorage(): Promise<void> {
  cache.clear()
  try {
    const keys = await AsyncStorage.getAllKeys()
    const ours = keys.filter((k) => k.startsWith(PREFIX))
    if (ours.length) await AsyncStorage.multiRemove(ours)
  } catch {
    /* ignore */
  }
}

export function getItem(key: string): string | null {
  return cache.get(key) ?? null
}

export function setItem(key: string, value: string): void {
  cache.set(key, value)
  AsyncStorage.setItem(key, value).catch(() => {})
}

export function removeItem(key: string): void {
  cache.delete(key)
  AsyncStorage.removeItem(key).catch(() => {})
}
