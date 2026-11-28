/* ============================================================
   PixelWallReveal — a wall of pixel blocks breaks apart in a
   staggered wave from the point the user clicked, uncovering
   whatever sits underneath.

   Performance:
   - 98 blocks on desktop, 45 on small screens.
   - Pure transform/opacity animation; no layout thrash.
   - The overlay unmounts as soon as the wave has passed.
   - prefers-reduced-motion renders the content directly.
   ============================================================ */

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'

const PALETTE = [
  'bg-cobalt-800',
  'bg-cobalt-800',
  'bg-cobalt-700',
  'bg-cobalt-600',
  'bg-cobalt-800',
  'bg-cobalt-700',
  'bg-lime-400',
  'bg-sky',
  'bg-coral',
]

function useSmallScreen() {
  const [small, setSmall] = useState(false)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined
    const mq = window.matchMedia('(max-width: 640px)')
    const update = () => setSmall(mq.matches)
    update()
    mq.addEventListener?.('change', update)
    return () => mq.removeEventListener?.('change', update)
  }, [])
  return small
}

export function PixelWallReveal({
  children,
  origin = null,
  className = '',
  cols,
  rows,
  coverMs = 900,
}) {
  const reduce = useReducedMotion()
  const small = useSmallScreen()
  const ref = useRef(null)
  const [covered, setCovered] = useState(() => !reduce)
  const [norm, setNorm] = useState({ x: 0.5, y: 0.5 })

  const gridCols = cols ?? (small ? 9 : 14)
  const gridRows = rows ?? (small ? 5 : 7)

  // Convert the click point (viewport coordinates) into a 0..1 point
  // inside this result box. Runs before paint, so the wave starts in
  // the right place.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !origin) {
      setNorm({ x: 0.5, y: 0.5 })
      return
    }
    const r = el.getBoundingClientRect()
    setNorm({
      x: Math.min(1, Math.max(0, (origin.x - r.left) / Math.max(1, r.width))),
      y: Math.min(1, Math.max(0, (origin.y - r.top) / Math.max(1, r.height))),
    })
  }, [origin])

  useEffect(() => {
    if (reduce) {
      setCovered(false)
      return undefined
    }
    setCovered(true)
    const t = setTimeout(() => setCovered(false), coverMs)
    return () => clearTimeout(t)
  }, [reduce, coverMs])

  const cells = useMemo(() => {
    const total = gridCols * gridRows
    return Array.from({ length: total }, (_, i) => {
      const cx = ((i % gridCols) + 0.5) / gridCols
      const cy = (Math.floor(i / gridCols) + 0.5) / gridRows
      const distance = Math.hypot(cx - norm.x, cy - norm.y)
      return {
        i,
        color: PALETTE[(i * 7 + Math.floor(distance * 10)) % PALETTE.length],
        delay: distance * 0.34 + ((i * 37) % 11) * 0.006,
        duration: 0.24 + ((i * 13) % 5) * 0.018,
      }
    })
  }, [gridCols, gridRows, norm])

  if (reduce) return <div className={className}>{children}</div>

  return (
    <div ref={ref} className={`relative ${className}`}>
      {children}

      {covered && (
        <div
          className="pointer-events-none absolute inset-0 z-20 grid overflow-hidden"
          style={{
            gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${gridRows}, minmax(0, 1fr))`,
          }}
          aria-hidden="true"
        >
          {cells.map((cell) => (
            <motion.span
              key={cell.i}
              className={`${cell.color} block h-full w-full`}
              initial={{ opacity: 1, scale: 1 }}
              animate={{ opacity: 0, scale: 0.35 }}
              transition={{
                delay: cell.delay,
                duration: cell.duration,
                ease: 'easeIn',
              }}
            />
          ))}
        </div>
      )}
    </div>
  )
}
