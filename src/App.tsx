import { Navigate, Route, Routes } from 'react-router-dom'
import Intro from './pages/Intro'
import Auth from './pages/Auth'
import { hasSeenIntro } from './lib/introState'

export default function App() {
  return (
    <>
      <Routes>
        {/* First launch shows the intro; returning visitors go straight to sign-in. */}
        <Route path="/" element={hasSeenIntro() ? <Navigate to="/auth" replace /> : <Intro />} />
        <Route path="/intro" element={<Intro />} />
        <Route path="/auth" element={<Auth />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <div className="grain" aria-hidden="true" />
    </>
  )
}
