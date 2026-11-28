import { lazy, Suspense, useState, useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'

// Route-level split: the landing page and the app are never needed at the
// same time, so each ships as its own chunk on first navigation.
const LandingPage = lazy(() =>
  import('./components/LandingPage').then((m) => ({ default: m.LandingPage })),
)
const TranslatorApp = lazy(() =>
  import('./components/TranslatorApp').then((m) => ({ default: m.TranslatorApp })),
)

export default function App() {
  const [darkMode, setDarkMode] = useState(() => {
    try {
      const saved = localStorage.getItem('yupbuddy_dark_mode')
      return saved ? JSON.parse(saved) : false
    } catch {
      return false
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem('yupbuddy_dark_mode', JSON.stringify(darkMode))
      if (darkMode) {
        document.documentElement.classList.add('dark')
      } else {
        document.documentElement.classList.remove('dark')
      }
    } catch {}
  }, [darkMode])

  return (
    <Suspense
      fallback={
        <div className="min-h-screen grid place-items-center bg-bg text-ink" role="status">
          Loading YupBuddy…
        </div>
      }
    >
      <Routes>
        <Route path="/" element={<LandingPage darkMode={darkMode} setDarkMode={setDarkMode} />} />
        <Route path="/app/*" element={<TranslatorApp darkMode={darkMode} setDarkMode={setDarkMode} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
