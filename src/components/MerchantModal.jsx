import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { X, Volume2, Smartphone, Sun, Moon } from 'lucide-react'
import { speak } from '../services/tts.js'

export function MerchantModal({ translation, onClose, speed = 1.0 }) {
  // 'dark' = Yellow on Pitch Black (ideal at night or high glare)
  // 'lime' = Pitch Black on Acid Lime (maximum daytime counter visibility)
  const [themeMode, setThemeMode] = useState('dark')
  const [wakeLockActive, setWakeLockActive] = useState(false)

  useEffect(() => {
    let wakeLock = null
    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator) {
          wakeLock = await navigator.wakeLock.request('screen')
          setWakeLockActive(true)
        }
      } catch {
        // graceful fallback
      }
    }
    requestWakeLock()

    return () => {
      if (wakeLock) {
        wakeLock.release().catch(() => {})
      }
    }
  }, [])

  if (!translation) return null

  const isDark = themeMode === 'dark'
  const bgColor = isDark ? '#10264A' : '#B9EF72'
  const textColor = isDark ? '#B9EF72' : '#10264A'
  const subColor = isDark ? 'rgba(255, 255, 255, 0.92)' : '#10264A'
  const pillBg = isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(16, 38, 74, 0.1)'
  const borderColor = isDark ? 'rgba(255, 255, 255, 0.18)' : 'rgba(16, 38, 74, 0.18)'

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        className="fixed inset-0 z-[99999] flex flex-col justify-between p-6 sm:p-10 select-none cursor-pointer"
        style={{ backgroundColor: bgColor }}
        onClick={onClose}
      >
        {/* Top Control Bar */}
        <div
          className="flex items-center justify-between w-full max-w-4xl mx-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <div
            className="flex items-center gap-2 px-4 py-2 rounded-full text-xs font-black tracking-wider uppercase backdrop-blur-md"
            style={{ backgroundColor: pillBg, color: isDark ? '#FFFFFF' : '#10264A', border: `1px solid ${borderColor}` }}
          >
            <Smartphone size={14} className="animate-pulse" style={{ color: textColor }} />
            <span>Show Phone to Counter / Taxi</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setThemeMode(m => m === 'dark' ? 'lime' : 'dark')}
              className="p-3 rounded-full cursor-pointer transition-transform active:scale-90"
              style={{ backgroundColor: pillBg, color: isDark ? '#FFFFFF' : '#10264A', border: `1px solid ${borderColor}` }}
              title="Toggle High-Contrast Palette"
            >
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-3 rounded-full cursor-pointer transition-transform active:scale-90"
              style={{ backgroundColor: pillBg, color: isDark ? '#FFFFFF' : '#10264A', border: `1px solid ${borderColor}` }}
              title="Close View"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Center Main High-Contrast Text */}
        <div className="flex-1 flex flex-col items-center justify-center text-center max-w-4xl mx-auto my-auto py-8">
          <motion.div
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', damping: 25, stiffness: 350 }}
            className="zh font-black tracking-normal leading-[1.1] w-full break-words select-none"
            style={{
              fontSize: 'clamp(44px, 12vw, 88px)',
              color: textColor,
              textShadow: isDark ? '0 4px 30px rgba(185, 239, 114, 0.3)' : 'none',
            }}
          >
            {translation.zh}
          </motion.div>

          <div
            className="text-lg md:text-2xl font-bold tracking-wide mt-6 max-w-2xl"
            style={{ color: subColor }}
          >
            {translation.pinyin}
          </div>

          <div
            className="text-sm md:text-base font-medium mt-2 italic max-w-xl opacity-75"
            style={{ color: subColor }}
          >
            "{translation.en}"
          </div>

          <div className="mt-8" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => speak({ text: translation.zh, lang: 'zh-CN', rate: speed })}
              className="flex items-center gap-2.5 px-7 py-4 rounded-2xl font-black text-sm md:text-base shadow-xl transition-transform active:scale-95 cursor-pointer"
              style={{
                backgroundColor: isDark ? '#B9EF72' : '#10264A',
                color: isDark ? '#10264A' : '#FFFFFF',
              }}
            >
              <Volume2 size={20} />
              <span>Broadcast Audio Loudly (🔊 播放)</span>
            </button>
          </div>
        </div>

        {/* Bottom Helper Bar */}
        <div className="flex items-center justify-between w-full max-w-4xl mx-auto text-xs font-semibold opacity-70">
          <div style={{ color: isDark ? '#FFFFFF' : '#10264A' }}>
            {wakeLockActive ? '🟢 Screen awake lock active' : '⚡ Max contrast mode enabled'}
          </div>
          <div style={{ color: isDark ? '#FFFFFF' : '#10264A' }}>
            Tap anywhere to close ✕
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  )
}
