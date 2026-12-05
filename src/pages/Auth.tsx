import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Stage } from '../components/Stage'
import { Wordmark } from '../components/Logo'
import { greeting } from '../lib/greeting'
import { getName } from '../lib/profile'
import './Auth.css'

type Mode = 'signin' | 'signup'

/**
 * Sign-in / sign-up screen.
 * UI only for now — Supabase auth gets wired in once the project URL and anon key exist.
 */
export default function Auth() {
  const [mode, setMode] = useState<Mode>('signin')
  const [notice, setNotice] = useState<string | null>(null)
  const [name] = useState(getName)
  const [hello] = useState(() => greeting(name))

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    setNotice('Authentication is not connected yet. Supabase comes next.')
  }

  const switchTo = (next: Mode) => {
    setMode(next)
    setNotice(null)
  }

  const isSignup = mode === 'signup'

  return (
    <Stage className="auth">
      <div className="auth__screen">
        <header className="auth__top">
          <Wordmark className="auth__wordmark" />
        </header>

        <main className="auth__body">
          <h1 className="auth__title">{isSignup ? 'Create your account.' : hello}</h1>

          <div className="auth__tabs" role="tablist" aria-label="Authentication mode">
            <span className="auth__tabs-indicator" data-mode={mode} aria-hidden="true" />
            <button role="tab" aria-selected={!isSignup} className={!isSignup ? 'is-active' : ''} onClick={() => switchTo('signin')}>
              Sign in
            </button>
            <button role="tab" aria-selected={isSignup} className={isSignup ? 'is-active' : ''} onClick={() => switchTo('signup')}>
              Create account
            </button>
          </div>

          <form className="auth__form" onSubmit={onSubmit} noValidate>
            {isSignup && (
              <label className="field">
                <span className="field__label">Name</span>
                <input type="text" name="name" autoComplete="name" placeholder="Your name" defaultValue={name} />
              </label>
            )}
            <label className="field">
              <span className="field__label">Email</span>
              <input type="email" name="email" autoComplete="email" placeholder="you@example.com" />
            </label>
            <label className="field">
              <span className="field__label">
                Password
                {!isSignup && (
                  <button
                    type="button"
                    className="field__aside"
                    onClick={() => setNotice('Password reset arrives with Supabase.')}
                  >
                    Forgot?
                  </button>
                )}
              </span>
              <input
                type="password"
                name="password"
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                placeholder={isSignup ? 'At least 8 characters' : '••••••••'}
              />
            </label>

            <button type="submit" className="auth__submit">
              {isSignup ? 'Create account' : 'Sign in'}
            </button>

            <p className="auth__notice" role="status" aria-live="polite">
              {notice}
            </p>
          </form>
        </main>

        <footer className="auth__footer">
          <Link to="/intro">Replay introduction</Link>
        </footer>
      </div>
    </Stage>
  )
}
