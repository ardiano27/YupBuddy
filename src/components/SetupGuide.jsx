/* ============================================================
   SetupGuide — honest status of the three provider slots.

   Nothing here pretends a service is connected: every row reads
   the same config the processing code actually uses. Endpoint
   values are displayed so a deployer can verify the build, but
   no credentials are ever shown or stored in the frontend.
   ============================================================ */

import { useState } from 'react'
import { ChevronDown, Server, ShieldCheck, Info } from 'lucide-react'
import { providerEndpoints, isSecureContext } from '../services/config.js'
import { getSttProvider } from '../services/stt.js'
import { getTranslateProvider } from '../services/translate.js'
import { getTtsProvider } from '../services/tts.js'

const ROWS = [
  {
    key: 'stt',
    title: 'Speech-to-text',
    variable: 'VITE_STT_ENDPOINT',
    contract: 'POST raw audio → { "text": "…" }',
    read: getSttProvider,
  },
  {
    key: 'translate',
    title: 'Translation',
    variable: 'VITE_TRANSLATE_ENDPOINT',
    contract: 'POST { text, source, target } → { "translation": "…" }',
    read: getTranslateProvider,
  },
  {
    key: 'tts',
    title: 'Text-to-speech',
    variable: 'VITE_TTS_ENDPOINT',
    contract: 'POST { text, lang, rate } → audio bytes',
    read: getTtsProvider,
  },
]

export function SetupGuide({ defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)
  const secure = isSecureContext()

  return (
    <div className="rounded-3xl border border-cobalt-100 dark:border-cobalt-800 bg-surface dark:bg-cobalt-900 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        className="w-full p-5 flex items-center justify-between gap-3 text-left cursor-pointer"
      >
        <span className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-cobalt-100 dark:bg-cobalt-800 flex items-center justify-center text-cobalt-600 dark:text-lime-300">
            <Server size={20} />
          </span>
          <span>
            <span className="block font-bold text-sm text-ink dark:text-white">Providers & setup</span>
            <span className="block text-xs text-muted dark:text-cobalt-400">
              Real status of speech, translation and audio in this build
            </span>
          </span>
        </span>
        <ChevronDown
          size={18}
          className={`shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="px-5 pb-5 space-y-4 border-t border-cobalt-100 dark:border-cobalt-800 pt-5">
          {ROWS.map(row => {
            const provider = row.read()
            const endpoint = providerEndpoints[row.key]
            return (
              <div key={row.key} className="p-4 rounded-2xl bg-bg dark:bg-cobalt-950 border border-cobalt-100 dark:border-cobalt-800 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-ink dark:text-white">{row.title}</span>
                  <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    provider.configured
                      ? 'bg-lime-100 text-ink dark:bg-lime-400'
                      : 'bg-cobalt-100 text-muted dark:bg-cobalt-800 dark:text-cobalt-300'
                  }`}>
                    {provider.configured ? 'Active' : 'Built-in fallback'}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-muted dark:text-cobalt-300">
                  {provider.label}{provider.detail ? ` · ${provider.detail}` : ''}
                </p>
                <code className="block text-[11px] font-mono break-all text-cobalt-600 dark:text-lime-300">
                  {endpoint || `${row.variable} not set`}
                </code>
                <p className="text-[11px] text-muted dark:text-cobalt-400">{row.contract}</p>
              </div>
            )
          })}

          <div className="flex gap-2.5 p-4 rounded-2xl bg-lime-100 dark:bg-lime-400/10 border border-lime-400/50">
            <ShieldCheck size={18} className="shrink-0 text-cobalt-600 dark:text-lime-300 mt-0.5" />
            <p className="text-xs leading-relaxed text-ink dark:text-white">
              Keep provider keys on your own backend. Frontend <code className="font-mono">VITE_*</code> values are
              public in the browser bundle by design — they are endpoint addresses only. Audio goes straight
              from the browser to the configured endpoint; nothing is stored on a server by this app.
            </p>
          </div>

          {!secure && (
            <p className="flex gap-2 text-xs leading-relaxed text-danger">
              <Info size={16} className="shrink-0 mt-0.5" />
              Microphone access needs HTTPS or localhost. Open this page over a secure connection before recording.
            </p>
          )}

          <p className="text-[11px] leading-relaxed text-muted dark:text-cobalt-400">
            Full request/response contracts and mainland-China provider notes are documented in
            <code className="font-mono mx-1">docs/PROVIDERS.md</code> in the project repository.
          </p>
        </div>
      )}
    </div>
  )
}
