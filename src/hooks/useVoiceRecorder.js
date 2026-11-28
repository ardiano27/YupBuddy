/* ============================================================
   useVoiceRecorder — real microphone capture.

   Guarantees (privacy):
   - Permission is requested only when the user presses record.
   - Every MediaStream track is stopped on stop, cancel and unmount;
     nothing records in the background.
   - Audio lives in memory for one processing pass, then the object
     URL (if the UI previews it) is the caller's to revoke. Nothing
     is written to disk or localStorage.

   Phases: idle → requesting-permission → recording → processing → idle
   Errors are thrown as VoiceError with a machine-readable code so the
   UI can render distinct states (permission-denied, unsupported, …).
   ============================================================ */

import { useCallback, useEffect, useRef, useState } from 'react'
import { isSecureContext, providerEndpoints } from '../services/config.js'
import { browserSttSupported, createLiveRecognition } from '../services/stt.js'

export class VoiceError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'VoiceError'
    this.code = code
  }
}

export const MAX_RECORDING_MS = 60_000

function pickMimeType() {
  if (typeof MediaRecorder === 'undefined') return ''
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']
  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c)) return c
    } catch {
      /* ignore */
    }
  }
  return ''
}

export function useVoiceRecorder() {
  const [phase, setPhase] = useState('idle') // idle | requesting-permission | recording | processing
  const [elapsedMs, setElapsedMs] = useState(0)
  const [liveText, setLiveText] = useState('') // streaming browser recognition while recording

  const streamRef = useRef(null)
  const recorderRef = useRef(null)
  const chunksRef = useRef([])
  const tickRef = useRef(null)
  const startedAtRef = useRef(0)
  const recognitionRef = useRef(null)
  const liveTextRef = useRef('')
  const onLiveTextRef = useRef(null)
  const stopRef = useRef(null)

  const teardown = useCallback(() => {
    if (tickRef.current) {
      clearInterval(tickRef.current)
      tickRef.current = null
    }
    try {
      recognitionRef.current?.abort()
    } catch {
      /* ignore */
    }
    recognitionRef.current = null
    streamRef.current?.getTracks().forEach((t) => {
      try {
        t.stop()
      } catch {
        /* ignore */
      }
    })
    streamRef.current = null
  }, [])

  // Unmount safety: never leave the microphone hot.
  useEffect(() => teardown, [teardown])

  const start = useCallback(
    async ({ lang = 'en-US', onLiveText } = {}) => {
      if (phase !== 'idle') return

      onLiveTextRef.current = typeof onLiveText === 'function' ? onLiveText : null
      liveTextRef.current = ''
      setLiveText('')

      if (!isSecureContext()) {
        throw new VoiceError('insecure-context', 'Microphone access requires HTTPS or localhost.')
      }
      if (!navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder === 'undefined') {
        throw new VoiceError(
          'unsupported',
          'This browser cannot record audio. Try Chrome, Edge or Safari 14.1+.',
        )
      }

      setPhase('requesting-permission')
      let stream
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      } catch (err) {
        setPhase('idle')
        if (err?.name === 'NotAllowedError' || err?.name === 'SecurityError') {
          throw new VoiceError('permission-denied', 'Microphone permission was denied.')
        }
        if (err?.name === 'NotFoundError' || err?.name === 'OverconstrainedError') {
          throw new VoiceError('no-mic', 'No microphone was found on this device.')
        }
        throw new VoiceError('mic-error', `Could not access the microphone (${err?.name || 'error'}).`)
      }

      streamRef.current = stream
      chunksRef.current = []

      // 1) Real audio capture — this is the recording itself.
      try {
        const mime = pickMimeType()
        const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream)
        rec.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunksRef.current.push(e.data)
        }
        recorderRef.current = rec
        rec.start()
      } catch {
        teardown()
        setPhase('idle')
        throw new VoiceError('recording-failed', 'Could not start audio recording in this browser.')
      }

      // 2) Live browser recognition (only when no upload endpoint is set).
      //    Real Web Speech API results — never simulated.
      if (!providerEndpoints.stt && browserSttSupported()) {
        const live = createLiveRecognition({
          lang,
          onInterim: (text) => {
            liveTextRef.current = text
            setLiveText(text)
            onLiveTextRef.current?.(text)
          },
          onFinal: (text) => {
            liveTextRef.current = text
            setLiveText(text)
            onLiveTextRef.current?.(text)
          },
        })
        if (live) {
          recognitionRef.current = live
          live.start()
        }
      }

      startedAtRef.current = Date.now()
      setElapsedMs(0)
      setPhase('recording')
      tickRef.current = setInterval(() => {
        const ms = Date.now() - startedAtRef.current
        setElapsedMs(ms)
        if (ms >= MAX_RECORDING_MS) stopRef.current?.()
      }, 100)
    },
    [phase, teardown],
  )

  /** Stop recording, finalise the audio blob and release the microphone. */
  const stop = useCallback(async () => {
    if (phase !== 'recording') return null
    setPhase('processing')
    const durationMs = Date.now() - startedAtRef.current
    if (tickRef.current) {
      clearInterval(tickRef.current)
      tickRef.current = null
    }

    // Stop recognition first and give final results a beat to arrive.
    const live = recognitionRef.current
    recognitionRef.current = null
    if (live) live.stop()

    // Finalise the recording into a Blob (real audio bytes).
    const recorder = recorderRef.current
    let blob = null
    if (recorder && recorder.state !== 'inactive') {
      blob = await new Promise((resolve) => {
        let settled = false
        const finish = () => {
          if (settled) return
          settled = true
          try {
            resolve(new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' }))
          } catch {
            resolve(null)
          }
        }
        recorder.onstop = finish
        try {
          recorder.stop()
        } catch {
          finish()
        }
        setTimeout(finish, 1500) // hard cap so the UI can never hang
      })
    }
    recorderRef.current = null
    chunksRef.current = []

    await new Promise((r) => setTimeout(r, 150)) // let final transcripts land

    const result = { blob, durationMs, liveText: liveTextRef.current }
    teardown()
    setPhase('idle')
    return result
  }, [phase, teardown])

  // Mirror the latest stop() for the auto-stop timer without touching refs
  // during render.
  useEffect(() => {
    stopRef.current = stop
  }, [stop])

  /** Abandon the recording without producing a result (cancel / unmount). */
  const cancel = useCallback(() => {
    teardown()
    recorderRef.current = null
    chunksRef.current = []
    liveTextRef.current = ''
    setLiveText('')
    setElapsedMs(0)
    setPhase('idle')
  }, [teardown])

  return { phase, elapsedMs, liveText, start, stop, cancel }
}
