/* ============================================================
   Provider configuration — endpoint locations only.
   Read from Vite env at build time (VITE_* is PUBLIC by design):
   no API keys belong in frontend code. Keys stay on your backend.
   See docs/PROVIDERS.md for the full contract and setup guide.
   ============================================================ */

const env = (typeof import.meta !== 'undefined' && import.meta.env) || {}

export const providerEndpoints = {
  /** POST audio bytes → { text } */
  stt: String(env.VITE_STT_ENDPOINT || '').trim(),
  /** POST { text, source, target } → { translation, pinyin? } */
  translate: String(env.VITE_TRANSLATE_ENDPOINT || '').trim(),
  /** POST { text, lang, rate } → audio bytes */
  tts: String(env.VITE_TTS_ENDPOINT || '').trim(),
}

/** Microphone and MediaRecorder require a secure context. */
export function isSecureContext() {
  if (typeof window === 'undefined') return false
  const host = window.location?.hostname
  return (
    window.isSecureContext === true ||
    window.location?.protocol === 'https:' ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '[::1]'
  )
}

/** Human-readable status shared by the app UI and the setup guide. */
export function getProviderStatus() {
  return {
    stt: providerEndpoints.stt
      ? { id: 'http', label: 'Custom speech endpoint', configured: true }
      : { id: 'browser-or-none', label: 'Browser speech recognition (when available)', configured: false },
    translate: providerEndpoints.translate
      ? { id: 'http', label: 'Custom translation endpoint', configured: true }
      : { id: 'offline', label: 'Offline phrase set', configured: false },
    tts: providerEndpoints.tts
      ? { id: 'http', label: 'Custom audio endpoint', configured: true }
      : { id: 'browser', label: 'Browser speech synthesis', configured: false },
  }
}
