import { useEffect, useRef, useState, type ReactNode } from 'react'
import { OverlayContext } from '../components/overlay'
import { Stage } from '../components/Stage'
import Focus from './Focus'
import Today from './Today'
import { activeStore } from '../lib/focus'
import { useStore } from '../lib/store'
import './AppShell.css'

const TABS: { id: string; label: string; icon: ReactNode }[] = [
  {
    id: 'today',
    label: 'Today',
    icon: (
      // a sun on the horizon
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path d="M3 17h18M6.5 17a5.5 5.5 0 0 1 11 0M12 6.5V4.5M5.6 9.1 4.2 7.7M18.4 9.1l1.4-1.4M7 20.5h10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'focus',
    label: 'Focus',
    icon: (
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <circle cx="12" cy="13" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M12 9.5V13l2.2 1.6M10 3.5h4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'progress',
    label: 'Progress',
    icon: (
      // a little activity grid
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <g fill="currentColor">
          <rect x="4" y="4" width="4.2" height="4.2" rx="1.2" opacity="0.45" />
          <rect x="9.9" y="4" width="4.2" height="4.2" rx="1.2" />
          <rect x="15.8" y="4" width="4.2" height="4.2" rx="1.2" opacity="0.7" />
          <rect x="4" y="9.9" width="4.2" height="4.2" rx="1.2" />
          <rect x="9.9" y="9.9" width="4.2" height="4.2" rx="1.2" opacity="0.45" />
          <rect x="15.8" y="9.9" width="4.2" height="4.2" rx="1.2" />
          <rect x="4" y="15.8" width="4.2" height="4.2" rx="1.2" opacity="0.7" />
          <rect x="9.9" y="15.8" width="4.2" height="4.2" rx="1.2" />
          <rect x="15.8" y="15.8" width="4.2" height="4.2" rx="1.2" opacity="0.45" />
        </g>
      </svg>
    ),
  },
]

function ComingSoon({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="soon">
      <h1 className="soon__title">{title}</h1>
      <p className="soon__text">{children}</p>
    </div>
  )
}

/**
 * The app after onboarding: three pages side by side. Swipe between them, or tap the tab bar,
 * which stays at the bottom of the screen at all times.
 */
export default function AppShell() {
  const pagesRef = useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState(0)
  const [overlay, setOverlay] = useState<HTMLElement | null>(null)
  const focusRunning = !!useStore(activeStore)

  useEffect(() => {
    const pages = pagesRef.current
    if (!pages) return
    let frame = 0
    const onScroll = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        setTab(Math.round(pages.scrollLeft / (pages.clientWidth || 1)))
      })
    }
    pages.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      pages.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [])

  const goTo = (index: number) => {
    const pages = pagesRef.current
    if (!pages) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    pages.scrollTo({ left: index * pages.clientWidth, behavior: reduced ? 'auto' : 'smooth' })
  }

  return (
    <Stage className="shell">
      <OverlayContext.Provider value={overlay}>
        {/* A low sunset glow resting just above the tab bar, behind every page */}
        <div className="shell__glow" aria-hidden="true" />
        <div ref={pagesRef} className="shell__pages">
          <section className="shell__page" aria-label="Today" inert={tab !== 0}>
            <Today />
          </section>
          <section className="shell__page" aria-label="Focus" inert={tab !== 1}>
            <Focus />
          </section>
          <section className="shell__page" aria-label="Progress" inert={tab !== 2}>
            <ComingSoon title="Progress">Your year at a glance, and where your time is going.</ComingSoon>
          </section>
        </div>

        <nav className="tabbar" aria-label="Sections">
          {TABS.map((t, i) => (
            <button
              key={t.id}
              className={`tabbar__tab${tab === i ? ' is-active' : ''}${t.id === 'focus' && focusRunning ? ' is-running' : ''}`}
              aria-current={tab === i ? 'page' : undefined}
              onClick={() => goTo(i)}
            >
              <span className="tabbar__icon">{t.icon}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </nav>

        <div ref={setOverlay} className="shell__overlay" />
      </OverlayContext.Provider>
    </Stage>
  )
}
