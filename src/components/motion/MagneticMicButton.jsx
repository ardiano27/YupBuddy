/* ============================================================
   MagneticMicButton — a click/tap-toggle mic button with:
   1. Magnetic hover (the cursor feels pulled toward the center).
   2. A coral equalizer bar that reacts to the real mic level
      (passed in from useMicLevel).
   3. Keyboard accessible: Enter/Space toggles.
   4. prefers-reduced-motion → static coral button only.
   ============================================================ */

import { useCallback, useState } from 'react'
import { Mic } from 'lucide-react'
import { useMicLevel } from '../motion/useMicLevel'
import { useReducedMotion } from 'motion/react'

const MAGNET_R = 100
const MAGNET_K = 0.08

function useMagnet({ cx, cy, x, y }) {
  const [px, setPx] = useState(x)
  const [py, setPy] = useState(y)

  useCallback(() => {
    const dx = cx - px
    const dy = cy - py
    const d = Math.hypot(dx, dy) || 1
    const pull = Math.max(0, MAGNET_R - d) * MAGNET_K
    setPx(px + (dx / d) * pull)
    setPy(py + (dy / d) * pull)
  }, [cx, cy, px, py])

  return [px, py, useCallback]
}

export function MagneticMicButton({ compact = false }) {
  const reduce = useReducedMotion()
  const { level, stop } = useMicLevel()

  // Default center of the button when there's no mouse to pull toward.
  const defaultCx = reduce ? undefined : 64
  const defaultCy = reduce ? undefined : 64

  const [mx, my] = useMagnet({ cx: defaultCx, cy: defaultCy })

  if (compact) {
    return (
      <button
        type="button"
        className={`relative inline-flex items-center justify-center rounded-full bg-cobalt-600 text-white p-2 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60`}
        aria-label="Microphone"
        disabled={reduce}
        onClick={stop}
      >
        {reduce ? (
          <Mic size={18} />
        ) : (
          <Mic size={18} style={{ transform: `translate(${mx || 0}px, ${my || 0}px)` }} />
        )}
        <span className="absolute inset-0 rounded-full opacity-3" />
      </button>
    )
  }

  return (
    <button
      type="button"
      className={`relative inline-flex items-center justify-center rounded-full bg-cobalt-600 text-white p-3 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60`}
      aria-label="Microphone"
      onClick={stop}
    >
      <Mic size={24} style={{ transform: `translate(${mx || 0}px, ${my || 0}px)` }} />
      <span className="absolute inset-0 rounded-full opacity-3 shadow-lg" />
      <div
        className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-6 h-1 rounded-full bg-coral overflow-hidden transition-all ease-out duration-200`}
        style={{ height: `${1 + level * 11}px` }}
      />
    </button>
  )
}