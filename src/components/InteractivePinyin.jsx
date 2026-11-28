import { useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Volume2 } from 'lucide-react'
import { speak } from '../services/tts.js'

export function InteractivePinyin({ pinyin, speed = 1.0 }) {
  const [activeWord, setActiveWord] = useState(null)

  if (!pinyin) return null

  // Split syllables / words cleanly
  const words = pinyin.split(/\s+/).filter(Boolean)

  const handleWordClick = (word, index) => {
    setActiveWord(index)
    // Clean punctuation from syllable
    const cleanWord = word.replace(/[.,!?;:()]/g, '')
    speak({ text: cleanWord, lang: 'zh-CN', rate: speed })
    setTimeout(() => {
      setActiveWord(null)
    }, 1500)
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 py-1">
      {words.map((word, i) => {
        const isSelected = activeWord === i
        return (
          <motion.button
            key={`${word}-${i}`}
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => handleWordClick(word, i)}
            className={`group relative inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg text-sm md:text-base font-semibold tracking-wide transition-all cursor-pointer ${
              isSelected
                ? 'bg-lime-400 text-ink shadow-sm ring-2 ring-cobalt-600'
                : 'text-cobalt-600 hover:bg-cobalt-100/70 hover:text-cobalt-700 dark:text-cobalt-300 dark:hover:bg-cobalt-800'
            }`}
            title="Tap syllable to hear pronunciation"
          >
            <span>{word}</span>
            <Volume2
              size={11}
              className={`opacity-0 group-hover:opacity-70 transition-opacity ${
                isSelected ? 'opacity-100 text-ink' : 'text-cobalt-500'
              }`}
            />

            {/* Micro tooltip feedback on tap */}
            <AnimatePresence>
              {isSelected && (
                <motion.span
                  initial={{ opacity: 0, y: 4, scale: 0.8 }}
                  animate={{ opacity: 1, y: -22, scale: 1 }}
                  exit={{ opacity: 0, y: -26, scale: 0.8 }}
                  className="absolute left-1/2 -translate-x-1/2 -top-1 px-1.5 py-0.5 rounded bg-ink text-white text-[10px] font-bold whitespace-nowrap shadow-md pointer-events-none z-20"
                >
                  🔊 Tone Audio
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        )
      })}
    </div>
  )
}
