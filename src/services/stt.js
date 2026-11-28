/* ============================================================
   Speech-to-text providers.

   Two real paths, chosen automatically:
   1. 'http'   — VITE_STT_ENDPOINT is set: recorded audio is uploaded
                 to your backend, which runs whichever STT engine you
                 configured (Tencent, Baidu, Whisper, …).
   2. 'browser' — Web Speech API (Chromium): recognition runs live
                 while recording. Availability depends on the browser
                 and, in Chrome, on Google's speech servers being
                 reachable — in mainland China this often fails, which
                 is why an honest "not configured" state exists.
   3. 'none'   — neither is available: recording still works, the UI
                 says transcription is not configured. NO fake text
                 is ever produced.

   Contract for VITE_STT_ENDPOINT (see docs/PROVIDERS.md):
     POST  <endpoint>?lang=en-US
     body  : raw audio bytes (audio/webm or audio/mp4)
     200   : { "text": "recognized speech" }
   ============================================================ */

import { providerEndpoints } from './config.js'

export class SttError extends Error {
  constructor(code, message, { status = 0 } = {}) {
    super(message)
    this.name = 'SttError'
    this.code = code
    this.status = status
  }
}

export function browserSttSupported() {
  if (typeof window === 'undefined') return false
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
}

export function getSttProvider() {
  if (providerEndpoints.stt) {
    return { id: 'http', label: 'Custom speech endpoint', detail: `POST ${providerEndpoints.stt}`, configured: true }
  }
  if (browserSttSupported()) {
    return { id: 'browser', label: 'Browser speech recognition', detail: 'Web Speech API (live, while recording)', configured: true }
  }
  return {
    id: 'none',
    label: 'Not configured',
    detail: 'No transcription endpoint set and this browser has no speech recognition',
    configured: false,
  }
}

/* ------------------------------------------------------------
   Live recognition (browser provider) — runs during recording.
   Interim results stream into the input box as the user speaks.
   ------------------------------------------------------------ */
export function createLiveRecognition({ lang = 'en-US', onInterim, onFinal }) {
  const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition
  if (!Ctor) return null

  const rec = new Ctor()
  let accumulated = ''

  rec.lang = lang
  rec.continuous = true
  rec.interimResults = true

  rec.onresult = (event) => {
    let interim = ''
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const r = event.results[i]
      if (r.isFinal) accumulated += r[0].transcript
      else interim += r[0].transcript
    }
    if (accumulated) onFinal?.(accumulated.trim())
    if (interim) onInterim?.(`${accumulated}${interim}`.trim())
  }
  // Errors (no-speech, network, not-allowed) are deliberately swallowed here:
  // recording continues, and the recognising step reports honestly if no
  // text ever arrives. Nothing is fabricated.
  rec.onerror = () => {}
  rec.onend = () => {}

  return {
    start() {
      try {
        rec.start()
      } catch {
        /* already started */
      }
    },
    stop() {
      try {
        rec.stop()
      } catch {
        /* not started */
      }
    },
    abort() {
      try {
        rec.abort()
      } catch {
        /* not started */
      }
    },
  }
}

/* ------------------------------------------------------------
   HTTP provider — upload the recorded blob to your backend.
   ------------------------------------------------------------ */
const MAX_AUDIO_BYTES = 10 * 1024 * 1024 // 10 MB upload guard

export async function transcribeBlob({ blob, lang = 'en-US', signal }) {
  const endpoint = providerEndpoints.stt
  if (!endpoint) {
    throw new SttError('not-configured', 'No speech-to-text endpoint is configured.')
  }
  if (!blob || blob.size === 0) {
    throw new SttError('empty-audio', 'No audio was captured to transcribe.')
  }
  if (blob.size > MAX_AUDIO_BYTES) {
    throw new SttError('too-large', 'The recording is too large to upload (10 MB limit).')
  }

  let res
  try {
    res = await fetch(`${endpoint}${endpoint.includes('?') ? '&' : '?'}lang=${encodeURIComponent(lang)}`, {
      method: 'POST',
      headers: { 'Content-Type': blob.type || 'audio/webm' },
      body: blob,
      signal,
    })
  } catch {
    throw new SttError('network', 'Could not reach the speech-to-text endpoint.')
  }
  if (!res.ok) {
    throw new SttError('http', `Transcription failed (HTTP ${res.status}).`, { status: res.status })
  }

  const data = await res.json().catch(() => null)
  const text = typeof data?.text === 'string' ? data.text.trim() : ''
  if (!text) {
    throw new SttError('empty-result', 'The transcription endpoint returned no text.')
  }
  return { text, provider: 'http' }
}
