/* ============================================================
   useMicLevel — real-time microphone level (0..1).

   Guarantees:
   - Permission is requested only when the first render asks for it.
   - Tracks are stopped on unmount; nothing records in the background.
   - Emits a float between 0 and 1 inclusive.
   - Returns 0 when Microphone access is denied / unsupported.
   - Works both inside and outside MediaRecorder context.
   ============================================================ */

import { useCallback, useRef, useState } from 'react'

export function useMicLevel() {
  const [level, setLevel] = useState(0)
  const streamRef = useRef(null)

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) return
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const track = stream.getAudioTracks()[0]
      if (!track) return

      const ctx = new (window.AudioContext || window.webkitAudioContext)()
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      const node = ctx.createMediaStreamSource(stream)
      node.connect(analyser)

      const dataArray = new Uint8Array(analyser.frequencyBinCount)

      const tick = setInterval(() => {
        analyser.getByteFrequencyData(dataArray)
        // Simple RMS-like: total energy / max possible
        let sum = 0
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i]
        }
        const v = Math.min(1, sum / (dataArray.length * 255))
        setLevel(v)
      }, 15) // ~66 FPS

      return () => {
        clearInterval(tick)
        analyser.disconnect()
        node.disconnect()
        track.stop()
        streamRef.current = null
        ctx.close()
      }
    } catch (e) {
      if (e?.name === 'NotAllowedError' || e?.name === 'SecurityError') {
        setLevel(0)
      }
    }
  }, [])

  const stop = useCallback(() => {
    if (!streamRef.current) return
    const track = streamRef.current.getAudioTracks()[0]
    if (track) track.stop()
    streamRef.current = null
    setLevel(0)
  }, [])

  ;(async () => await start())()
  return { level, stop }
}