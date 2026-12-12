import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './styles/global.css'

/*
 * Testing shortcut: open any page with ?reset (for example localhost:5173/?reset) to wipe
 * everything Flowstate has saved and start onboarding again as a first-time visitor.
 * It only exists while developing: `import.meta.env.DEV` is false in the published build,
 * so this whole block is removed from the real app.
 */
if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('reset')) {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith('flowstate.'))
      .forEach((key) => localStorage.removeItem(key))
  } catch {
    /* storage unavailable: nothing saved to clear */
  }
  window.history.replaceState(null, '', '/')
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
