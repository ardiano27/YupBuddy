/* ============================================================
   VoicePTT — a real, click/tap-toggled microphone control.

   The button reflects the actual pipeline state. It is a plain
   <button>, so Enter/Space work without extra handlers; holding
   is never required. Microphone permission is requested only by
   the parent's onToggle callback on an explicit user action.
   ============================================================ */

import { Mic, RefreshCw } from 'lucide-react'

const LABELS = {
  idle: 'Tap to speak',
  'requesting-permission': 'Waiting for microphone permission…',
  recording: 'Recording — tap to stop',
  processing: 'Preparing audio…',
  recognizing: 'Recognizing speech…',
  translating: 'Translating…',
  completed: 'Done · tap to record again',
  failed: 'Failed · tap to retry',
  'permission-denied': 'Microphone blocked · tap to retry',
}

function formatDuration(ms = 0) {
  const s = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function SoundwaveBars({ active }) {
  return (
    <div className={`soundwave ${active ? 'active' : ''} justify-center`} aria-hidden="true">
      {Array.from({ length: 7 }, (_, i) => (
        <div key={i} className="soundwave-bar bg-white" />
      ))}
    </div>
  )
}

export function VoicePTTButton({ state = 'idle', onToggle, elapsedMs = 0, compact = false }) {
  const isRecording = state === 'recording'
  const isRequesting = state === 'requesting-permission'
  const isWorking = ['processing', 'recognizing', 'translating'].includes(state)
  const busy = isRequesting || isWorking
  const label = LABELS[state] || LABELS.idle

  if (compact) {
    return (
      <MagneticMicButton compact={true} />
    )
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative flex items-center justify-center">
        {isRecording && (
          <>
            <div className="ptt-pulse-ring" />
            <div className="ptt-pulse-ring-2" />
          </>
        )}
        <button
          type="button"
          onClick={onToggle}
          disabled={busy}
          aria-pressed={isRecording}
          aria-label={`${label}. Microphone control`}
          className={`ptt-btn ${isRecording ? 'recording' : ''} ${isWorking || isRequesting ? 'processing' : ''}`}
        >
          {busy ? (
            <RefreshCw size={26} color="white" className="animate-spin" />
          ) : isRecording ? (
            <SoundwaveBars active={true} />
          ) : (
            <Mic size={28} color="white" />
          )}
        </button>
      </div>
      <div className="flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase">
        {isRecording ? (
          <span className="text-danger flex items-center gap-1.5 tabular-nums">
            <span className="w-2 h-2 rounded-full bg-danger inline-block animate-pulse" />
            Recording {formatDuration(elapsedMs)} · tap to stop
          </span>
        ) : busy ? (
          <span className="text-cobalt-500 dark:text-lime-300 flex items-center gap-1.5">
            {label}
          </span>
        ) : (
          <span className="text-muted dark:text-cobalt-300">{label}</span>
        )}
      </div>
    </div>
  )
}
