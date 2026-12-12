import { useSyncExternalStore } from 'react'

/**
 * A value saved on this device that every screen shares: when one page changes it,
 * every other page showing it updates too (Today and Focus are both open at once).
 *
 * It reads storage the first time it's asked, not when the app loads, so the ?reset
 * testing shortcut in main.tsx can clear storage first.
 */
export type Store<T> = {
  get: () => T
  set: (next: T | ((prev: T) => T)) => void
  subscribe: (listener: () => void) => () => void
}

export function createStore<T>(read: () => T, write: (value: T) => void): Store<T> {
  let loaded = false
  let value: T
  const listeners = new Set<() => void>()

  const get = () => {
    if (!loaded) {
      value = read()
      loaded = true
    }
    return value
  }

  return {
    get,
    set(next) {
      value = typeof next === 'function' ? (next as (prev: T) => T)(get()) : next
      loaded = true
      write(value)
      listeners.forEach((listener) => listener())
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get)
}
