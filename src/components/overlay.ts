import { createContext } from 'react'

/** Where pages put things that must sit above everything, tab bar included (like the log sheet) */
export const OverlayContext = createContext<HTMLElement | null>(null)
