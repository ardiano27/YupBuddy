/* ============================================================
   DecodedText — the "decode" result treatment.

   1. Tone-marked pinyin arrives syllable by syllable.
   2. The Chinese resolves out of a pixel wall (PixelWallReveal),
      with the wave starting at the click point that asked for it.
   3. While audio plays, the matching pinyin syllable is highlighted.

   All timing is driven by props so the same component can replay
   on demand; prefers-reduced-motion shows the final state at once.
   ============================================================ */

import { useEffect, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { PixelWallReveal } from './PixelWallReveal'

export function DecodedText({
  pinyin = '',
  zh,
  origin = null,
  activeIndex = -1,
  zhClassName = '',
  className = '',
}) {
  const reduce = useReducedMotion()
  const words = useMemo(() => pinyin.split(/\s+/).filter(Boolean), [pinyin])
  const [phase, setPhase] = useState(reduce ? 'done' : 'pinyin')

  useEffect(() => {
    if (reduce || !words.length) {
      setPhase('done')
      return undefined
    }
    setPhase('pinyin')
    const t = setTimeout(() => setPhase('done'), words.length * 70 + 240)
    return () => clearTimeout(t)
  }, [pinyin, words.length, reduce])

  return (
    <div className={className}>
      {/* Pinyin, syllable by syllable. */}
      <div className="flex flex-wrap items-center gap-1.5" aria-label="Pinyin">
        {words.map((word, i) => {
          const active = activeIndex === i
          return (
            <motion.span
              key={`${word}-${i}`}
              initial={reduce ? false : { opacity: 0, y: 7, filter: 'blur(5px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{
                delay: reduce ? 0 : i * 0.07,
                duration: 0.26,
                ease: [0.16, 1, 0.3, 1],
              }}
              className={`inline-flex px-2 py-0.5 text-sm font-bold tracking-wide transition-colors duration-150 md:text-base ${
                active
                  ? 'bg-lime-400 text-ink shadow-[2px_2px_0_0_var(--color-cobalt-600)]'
                  : 'text-cobalt-600 dark:text-lime-300'
              }`}
            >
              {word}
            </motion.span>
          )
        })}
      </div>

      {/* Chinese resolves from pixel blocks. The invisible copy reserves the
          exact height so the reveal never shifts the layout. */}
      <div className="relative mt-3">
        <p className={`invisible ${zhClassName}`} aria-hidden="true">
          {zh}
        </p>

        {phase === 'done' && (
          <div className="absolute inset-0">
            <PixelWallReveal origin={origin} className="h-full">
              <p className={zhClassName} lang="zh-CN">
                {zh}
              </p>
            </PixelWallReveal>
          </div>
        )}
      </div>
    </div>
  )
}
