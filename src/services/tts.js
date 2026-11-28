/* ============================================================
   Text-to-speech providers.

   1. 'http'    — VITE_TTS_ENDPOINT: { text, lang, rate } → audio bytes,
                  played through an Audio element.
   2. 'browser' — speechSynthesis, built into every modern browser.
                  Real synthesis, offline, no key required. Voice
                  availability depends on the OS language packs.

   If the configured HTTP endpoint fails we fall back to the browser
   voice rather than failing silently — both are real synthesis.
   ============================================================ */

import { providerEndpoints } from './config.js'

export class TtsError extends Error {
  constructor(code, message, { status = 0 } = {}) {
    super(message)
    this.name = 'TtsError'
    this.code = code
    this.status = status
  }
}

export function browserTtsSupported() {
  return typeof window !== 'undefined' && Boolean(window.speechSynthesis)
}

export function getTtsProvider() {
  if (providerEndpoints.tts) {
    return { id: 'http', label: 'Custom audio endpoint', configured: true }
  }
  if (browserTtsSupported()) {
    return { id: 'browser', label: 'Browser speech synthesis', detail: 'speechSynthesis API', configured: true }
  }
  return { id: 'none', label: 'Not available', detail: 'This browser has no speech synthesis', configured: false }
}

let httpAudioUrl = null

function speakWithBrowser(text, lang, rate) {
  if (!browserTtsSupported()) return false
  window.speechSynthesis.cancel()
  const utt = new SpeechSynthesisUtterance(text)
  utt.lang = lang
  utt.rate = rate
  window.speechSynthesis.speak(utt)
  return true
}

/**
 * Speak `text`. Returns a promise resolving to the provider actually used,
 * or null when nothing could play. Callers may ignore the result.
 */
export async function speak({ text, lang = 'zh-CN', rate = 1.0 }) {
  if (!text) return null

  if (providerEndpoints.tts) {
    try {
      const res = await fetch(providerEndpoints.tts, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, lang, rate }),
      })
      if (res.ok) {
        const blob = await res.blob()
        if (blob.size > 0) {
          if (httpAudioUrl) URL.revokeObjectURL(httpAudioUrl)
          httpAudioUrl = URL.createObjectURL(blob)
          const el = new Audio(httpAudioUrl)
          await el.play().catch(() => {})
          return 'http'
        }
      }
    } catch {
      /* fall through to browser TTS */
    }
  }

  return speakWithBrowser(text, lang, rate) ? 'browser' : null
}
