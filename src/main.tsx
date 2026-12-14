import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { seedDemoYear } from './lib/demoSeed'
import './styles/global.css'

/*
 * Testing shortcuts (dev only — stripped from production builds):
 * - ?reset wipes everything Flowstate has saved and replays onboarding.
 * - ?demo  seeds a realistic year of consistent focus logs and sunset postcards.
 */
if (import.meta.env.DEV) {
  const params = new URLSearchParams(window.location.search)
  if (params.has('reset')) {
    try {
      Object.keys(localStorage)
        .filter((key) => key.startsWith('flowstate.'))
        .forEach((key) => localStorage.removeItem(key))
    } catch {
      /* storage unavailable: nothing saved to clear */
    }
    window.history.replaceState(null, '', '/')
  } else if (params.has('demo')) {
    seedDemoYear()
    window.history.replaceState(null, '', '/')
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
