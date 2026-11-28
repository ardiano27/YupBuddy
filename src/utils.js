// ============================================================
// utils.js — localStorage helpers and real check-in streaks.
// Translation, speech and audio live in src/services/ instead.
// ============================================================

export const LS_HISTORY  = 'yupbuddy_history_v2'
export const LS_SETTINGS = 'yupbuddy_settings_v2'

export function loadHistory() {
  // Empty by default — real entries only. No seeded sample data.
  try {
    const raw = localStorage.getItem(LS_HISTORY)
    return raw ? JSON.parse(raw) : []
  } catch { return [] }
}

export function saveHistory(items) {
  try { localStorage.setItem(LS_HISTORY, JSON.stringify(items)) } catch {}
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(LS_SETTINGS)
    return raw ? JSON.parse(raw) : { speed: 1.0, darkMode: false }
  } catch { return { speed: 1.0, darkMode: false } }
}

export function saveSettings(s) {
  try { localStorage.setItem(LS_SETTINGS, JSON.stringify(s)) } catch {}
}

export function groupByDate(items) {
  const groups = {}
  items.forEach(item => {
    const d = new Date(item.ts)
    const today = new Date()
    const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1)
    let label
    if (d.toDateString() === today.toDateString()) label = 'Today'
    else if (d.toDateString() === yesterday.toDateString()) label = 'Yesterday'
    else label = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
    if (!groups[label]) groups[label] = []
    groups[label].push(item)
  })
  return groups
}

/* ---------------------------------------------------------------
   Real check-in streak — counted from actual opens of the Learn tab,
   stored on this device. No fabricated numbers.
   --------------------------------------------------------------- */
export const LS_STREAK = 'yupbuddy_streak_v1'

export function loadStreak() {
  try {
    const raw = localStorage.getItem(LS_STREAK)
    if (!raw) return { count: 0, last: null }
    const parsed = JSON.parse(raw)
    return { count: parsed.count || 0, last: parsed.last || null }
  } catch {
    return { count: 0, last: null }
  }
}

export function touchStreak() {
  const today = new Date().toDateString()
  const current = loadStreak()
  if (current.last === today) return current

  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  const continued = current.last === yesterday.toDateString()
  const next = { count: continued ? current.count + 1 : 1, last: today }
  try {
    localStorage.setItem(LS_STREAK, JSON.stringify(next))
  } catch {}
  return next
}
