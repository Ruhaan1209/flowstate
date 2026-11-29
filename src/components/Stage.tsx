import type { ReactNode } from 'react'
import './Stage.css'

/**
 * The app's screen. On a phone it is the full screen; on larger displays it becomes a
 * phone-proportioned stage floating in the dusk, so Flowstate always feels like an app.
 */
export function Stage({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className="backdrop">
      <div className={`stage ${className}`}>{children}</div>
    </div>
  )
}
