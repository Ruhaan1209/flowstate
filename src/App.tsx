import { Navigate, Route, Routes } from 'react-router-dom'
import Intro from './pages/Intro'
import AppShell from './pages/AppShell'
import { hasSeenIntro } from './lib/introState'

/*
 * These check onboarding each time a route renders, not once when the page loads:
 * finishing onboarding changes the answer mid-visit, and a check made at load
 * would still send the person back to the start.
 */
function Home() {
  return hasSeenIntro() ? <Navigate to="/app" replace /> : <Intro />
}

function AfterOnboarding() {
  return hasSeenIntro() ? <AppShell /> : <Navigate to="/" replace />
}

export default function App() {
  return (
    <>
      <Routes>
        {/* First launch shows onboarding; after that the app opens straight to Today. No account needed. */}
        <Route path="/" element={<Home />} />
        <Route path="/intro" element={<Intro />} />
        <Route path="/app" element={<AfterOnboarding />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <div className="grain" aria-hidden="true" />
    </>
  )
}
