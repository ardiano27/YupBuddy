import { useState, useEffect, useRef, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  Volume2, Copy, Bookmark, History, BookOpen,
  Settings, RefreshCw, Sparkles, Languages,
  Search, Star, X, ArrowLeftRight, Maximize2,
  AlertCircle, Target, RotateCcw,
  Sun, Moon, Home, Trash2, Flame, Mic, Info
} from 'lucide-react'
import { Button } from './ui/Button'
import { Logo } from './ui/Logo'
import { MerchantModal } from './MerchantModal'
import { MagneticMicButton } from './motion/MagneticMicButton'
import { VoicePTTButton } from './VoicePTT'
import { InteractivePinyin } from './InteractivePinyin'
import { SetupGuide } from './SetupGuide'
import { SCENARIOS, FLASHCARDS } from '../data'
import {
  loadHistory, saveHistory, loadSettings, saveSettings,
  groupByDate, touchStreak
} from '../utils'
import { getProviderStatus } from '../services/config.js'
import { useVoiceRecorder } from '../hooks/useVoiceRecorder'
import { getSttProvider, transcribeBlob } from '../services/stt'
import { translate, getTranslateProvider, OFFLINE_PHRASE_COUNT } from '../services/translate'
import { getTtsProvider, speak } from '../services/tts'

const REC_LANG = { 'en-zh': 'en-US', 'zh-en': 'zh-CN' }

const STATE_LABELS = {
  idle: 'Idle · ready',
  'requesting-permission': 'Requesting microphone permission',
  recording: 'Recording audio',
  processing: 'Processing audio',
  recognizing: 'Recognizing speech',
  translating: 'Translating',
  completed: 'Completed',
  failed: 'Failed',
  'permission-denied': 'Permission denied',
}

function formatDuration(ms) {
  const s = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// ================================================================
// COMPONENT: connectivity badge (real browser status — no fake ping)
// ================================================================
function StatusBadge({ online }) {
  return (
    <div className="text-xs font-bold text-muted dark:text-cobalt-200 bg-surface/80 dark:bg-cobalt-900/80 border border-border rounded-full px-3 py-1 flex items-center gap-2">
      <div className={`ping-dot ${online ? 'good' : 'bad'}`} />
      <span>{online ? 'Online' : 'Offline'}</span>
      <span className="hidden font-extrabold text-cobalt-600 dark:text-lime-400 sm:inline">
        · history saved locally
      </span>
    </div>
  )
}

// ================================================================
// TAB 1: TRANSLATE VIEW (Hero of the App)
// ================================================================
function TranslateView({ settings, showToast }) {
  const [inputText, setInputText] = useState('')
  // null until a real lookup produces a result — no fabricated pre-fill.
  const [translation, setTranslation] = useState(null)
  const [noMatch, setNoMatch] = useState(false) // honest "not in phrase set" notice
  const [pipeState, setPipeState] = useState('idle')
  // idle | processing | recognizing | translating | completed | failed | permission-denied
  const [pipeError, setPipeError] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [merchantOpen, setMerchantOpen] = useState(false)
  const [bookmarked, setBookmarked] = useState(false)
  const [langMode, setLangMode] = useState('en-zh') // 'en-zh' | 'zh-en'
  const [activeChip, setActiveChip] = useState(null)
  const [audioPreview, setAudioPreview] = useState(null) // { url, durationMs } of the real recording

  const recorder = useVoiceRecorder()
  const sttProvider = getSttProvider()
  const ttsProvider = getTtsProvider()
  const translateProvider = getTranslateProvider()

  const audioUrlRef = useRef(null)
  const releaseAudioPreview = () => {
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current)
      audioUrlRef.current = null
    }
    setAudioPreview(null)
  }
  // Never leave an object URL behind when the view unmounts.
  useEffect(() => () => { if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current) }, [])

  // The single visible voice state: raw mic phases win while the recorder is
  // active, otherwise the translation pipeline phase drives the UI.
  const displayState = recorder.phase !== 'idle' ? recorder.phase : pipeState
  const isBusy = ['requesting-permission', 'recording', 'processing', 'recognizing', 'translating'].includes(displayState)
  const isErrorState = displayState === 'failed' || displayState === 'permission-denied'

  // ------------------------------------------------------------------
  // Translation — real provider call. The offline phrase set reports
  // "no match" honestly instead of inventing a sentence. HTTP errors
  // are surfaced to the UI verbatim.
  // ------------------------------------------------------------------
  const runTranslate = async (text) => {
    const t = (text ?? inputText).trim()
    if (!t) {
      setPipeState('failed')
      setPipeError({ stage: 'translate', code: 'empty', message: 'Nothing to translate — type or record something first.' })
      return
    }
    setPipeState('translating')
    setPipeError(null)
    setNoMatch(false)
    setIsLoading(true)
    setBookmarked(false)
    try {
      const res = await translate({
        text: t,
        from: langMode === 'en-zh' ? 'en' : 'zh',
        to: langMode === 'en-zh' ? 'zh' : 'en',
      })
      if (!res.matched) {
        setTranslation(null)
        setNoMatch(true)
        setPipeState('completed')
        showToast('No match in the offline phrase set')
        return
      }
      // `en` is always English and `zh` always Chinese — history, cards and
      // Merchant View stay correct in both directions.
      const result = langMode === 'en-zh'
        ? { en: t, zh: res.text, pinyin: res.pinyin, dir: 'en-zh', provider: res.provider }
        : { en: res.text, zh: t, pinyin: res.pinyin, dir: 'zh-en', provider: res.provider }
      setTranslation(result)
      const hist = loadHistory()
      saveHistory([{ id: `h${Date.now()}`, starred: false, ts: Date.now(), ...result }, ...hist.slice(0, 49)])
      setPipeState('completed')
      showToast(res.provider === 'http' ? 'Translated via your endpoint' : 'Translated · offline phrase set')
    } catch (err) {
      setPipeState('failed')
      setPipeError({
        stage: 'translate',
        code: err?.code || 'translate-failed',
        message: err?.message || 'Translation failed.',
      })
    } finally {
      setIsLoading(false)
    }
  }

  // ------------------------------------------------------------------
  // Real microphone → recognition → translation. No demo fallback:
  // when no provider yields text, the UI says so plainly.
  // ------------------------------------------------------------------
  const handleMicToggle = () => {
    if (isBusy && recorder.phase !== 'recording') return
    if (recorder.phase === 'recording') void handleStopRecording()
    else if (recorder.phase === 'idle') void handleStartRecording()
  }

  const handleStartRecording = async () => {
    setPipeState('idle')
    setPipeError(null)
    setNoMatch(false)
    releaseAudioPreview()
    try {
      await recorder.start({
        lang: REC_LANG[langMode],
        onLiveText: (t) => setInputText(t), // real streaming transcript
      })
    } catch (err) {
      const code = err?.code || 'mic-error'
      setPipeState(code === 'permission-denied' ? 'permission-denied' : 'failed')
      setPipeError({ stage: 'voice', code, message: err?.message || 'The microphone could not be started.' })
    }
  }

  const handleStopRecording = async () => {
    setPipeState('processing')
    const result = await recorder.stop()
    if (!result) return
    const { blob, durationMs, liveText } = result

    // Real captured audio preview — never persisted, URL revoked on replace.
    if (blob && blob.size > 0) {
      releaseAudioPreview()
      audioUrlRef.current = URL.createObjectURL(blob)
      setAudioPreview({ url: audioUrlRef.current, durationMs })
    }

    setPipeState('recognizing')
    let source = ''
    try {
      if (sttProvider.id === 'http') {
        const r = await transcribeBlob({ blob, lang: REC_LANG[langMode] })
        source = r.text
      } else {
        source = liveText || '' // Web Speech API results captured while recording
      }
    } catch (err) {
      setPipeState('failed')
      setPipeError({
        stage: 'voice',
        code: err?.code || 'stt-failed',
        message: err?.message || 'Speech recognition failed.',
      })
      return
    }

    if (!source.trim()) {
      const unconfigured = sttProvider.id === 'none'
      setPipeState('failed')
      setPipeError({
        stage: 'voice',
        code: unconfigured ? 'stt-not-configured' : 'no-speech',
        message: unconfigured
          ? 'Transcription is not configured here: no speech endpoint is set and this browser has no speech recognition. Your audio was captured — connect a provider in the setup guide to transcribe it.'
          : 'No speech was recognised. Try again closer to the microphone, or type the phrase instead. Browser recognition may be unreachable in mainland China — a custom endpoint is more reliable.',
      })
      return
    }
    setInputText(source)
    await runTranslate(source)
  }

  const handleRetry = () => {
    if (pipeError?.stage === 'translate') runTranslate(inputText)
    else handleStartRecording()
  }

  const handleCopy = (text) => {
    navigator.clipboard?.writeText(text)
      .then(() => showToast('Copied to clipboard! 📋'))
      .catch(() => showToast('Copy failed'))
  }

  const handleBookmark = () => {
    setBookmarked(b => !b)
    if (!bookmarked) {
      showToast('Saved to Starred Phrases! ⭐')
      if (translation) {
        const hist = loadHistory()
        const updated = hist.map(h => h.zh === translation.zh ? { ...h, starred: true } : h)
        saveHistory(updated)
      }
    }
  }

  // Quick-picks load real phrase-set data instantly — no fake latency.
  const handleScenarioSelect = (s) => {
    setLangMode('en-zh')
    setActiveChip(s.id)
    setInputText(s.en)
    setTranslation({ en: s.en, zh: s.zh, pinyin: s.pinyin, dir: 'en-zh', provider: 'offline' })
    setNoMatch(false)
    setPipeError(null)
    setPipeState('completed')
    setBookmarked(false)
    releaseAudioPreview()
    showToast(`Loaded: ${s.label}`)
  }

  const swapLanguages = () => {
    setLangMode(m => m === 'en-zh' ? 'zh-en' : 'en-zh')
    if (translation) {
      setInputText(langMode === 'en-zh' ? translation.zh : translation.en)
      setTranslation({ ...translation, dir: langMode === 'en-zh' ? 'zh-en' : 'en-zh' })
      setPipeState('completed')
    }
  }

  return (
    <div className="space-y-6">
      {/* Every visible state maps to a real step in the pipeline. */}
      <div className="flex items-center justify-center gap-2" role="status" aria-live="polite">
        <span className={`w-2 h-2 rounded-full ${
          isErrorState ? 'bg-danger' : displayState === 'completed' ? 'bg-lime-400' : 'bg-cobalt-500'
        }`} />
        <span className="text-[11px] font-black uppercase tracking-wider text-muted dark:text-cobalt-300">
          {STATE_LABELS[displayState]}
        </span>
        {displayState === 'recording' && (
          <span className="text-[11px] font-bold tabular-nums text-cobalt-600 dark:text-lime-300">
            · {formatDuration(recorder.elapsedMs)}
          </span>
        )}
      </div>

      {/* Real errors — never hidden, always retryable. */}
      {pipeError && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="error-banner flex items-start justify-between gap-3"
          role="alert"
        >
          <div className="flex items-start gap-2">
            <AlertCircle size={18} className="shrink-0 mt-0.5" />
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider">
                {pipeError.stage === 'voice' ? 'Voice pipeline' : 'Translation'}
              </p>
              <p className="text-sm leading-relaxed">{pipeError.message}</p>
            </div>
          </div>
          <button
            onClick={handleRetry}
            className="text-xs font-bold underline cursor-pointer hover:opacity-80 shrink-0"
          >
            Retry
          </button>
        </motion.div>
      )}

      {/* Honest "no dictionary match" — never a fabricated result. */}
      {noMatch && !pipeError && (
        <div className="flex items-start gap-2.5 p-4 rounded-2xl bg-lime-100 dark:bg-lime-400/10 border border-lime-400/50 text-ink dark:text-white">
          <Info size={18} className="shrink-0 mt-0.5 text-cobalt-600 dark:text-lime-300" />
          <p className="text-xs leading-relaxed">
            No match in the offline phrase set ({OFFLINE_PHRASE_COUNT} phrases). Nothing was saved to
            history. Connect a translation endpoint for arbitrary sentences, or try a quick-pick below.
          </p>
        </div>
      )}

      {/* Language Switcher */}
      <div className="flex items-center justify-center">
        <div className="bg-surface dark:bg-cobalt-900 border border-cobalt-200 dark:border-cobalt-800 rounded-full p-1.5 flex items-center gap-2 shadow-sm">
          <button
            type="button"
            onClick={() => setLangMode('en-zh')}
            aria-pressed={langMode === 'en-zh'}
            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              langMode === 'en-zh'
                ? 'bg-cobalt-600 text-white shadow-sm'
                : 'text-muted dark:text-cobalt-300 hover:text-ink'
            }`}
          >
            🇬🇧 English
          </button>

          <button
            type="button"
            onClick={swapLanguages}
            className="w-8 h-8 rounded-full bg-lime-400 text-ink flex items-center justify-center hover:scale-110 active:rotate-180 transition-all cursor-pointer shadow-xs"
            title="Swap source and target languages"
            aria-label="Swap languages"
          >
            <ArrowLeftRight size={14} className="font-black" />
          </button>

          <button
            type="button"
            onClick={() => setLangMode('zh-en')}
            aria-pressed={langMode === 'zh-en'}
            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              langMode === 'zh-en'
                ? 'bg-cobalt-600 text-white shadow-sm'
                : 'text-muted dark:text-cobalt-300 hover:text-ink'
            }`}
          >
            🇨🇳 中文 (Mandarin)
          </button>
        </div>
      </div>

      {/* Honest disclosure about what is actually connected. */}
      <p className="text-center text-[11px] font-semibold leading-relaxed text-muted dark:text-cobalt-400">
        Translation: {translateProvider.configured ? 'your endpoint' : `offline phrase set (${OFFLINE_PHRASE_COUNT} phrases)`}
        {' · '}Speech: {sttProvider.configured ? sttProvider.label : 'not configured here'}
        {' · '}Audio: {ttsProvider.label}. No credentials are stored in this browser.
      </p>

      {/* Quick Scenario Chips — real phrase-set data. */}
      <div>
        <div className="flex items-center justify-between mb-2 px-1">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-muted dark:text-cobalt-400">
            Survival Quick-Picks
          </span>
          <span className="text-[11px] font-bold text-cobalt-600 dark:text-lime-300">Tap to load</span>
        </div>
        <div className="chips-scroll py-1">
          {SCENARIOS.map(s => (
            <button
              key={s.id}
              onClick={() => handleScenarioSelect(s)}
              className={`chip ${activeChip === s.id ? 'active' : ''}`}
            >
              <span>{s.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Two-column workspace. */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* INPUT */}
        <div className="bg-surface dark:bg-cobalt-900 border border-cobalt-200 dark:border-cobalt-800 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col justify-between relative">
          <div>
            <div className="flex items-center justify-between mb-3 text-xs font-bold text-muted dark:text-cobalt-400">
              <span>{langMode === 'en-zh' ? 'ENGLISH INPUT' : 'CHINESE INPUT'}</span>
              <span>{inputText.length} / 300</span>
            </div>
            <div className="relative">
              <textarea
                value={inputText}
                onChange={e => setInputText(e.target.value)}
                placeholder={
                  langMode === 'en-zh'
                    ? 'Type what you want to say in English, or tap the mic below…'
                    : '输入您想说的中文，或点击下方麦克风…'
                }
                rows={5}
                maxLength={300}
                className="w-full p-3.5 pr-14 pb-14 rounded-2xl bg-bg dark:bg-cobalt-950/70 border border-cobalt-100 dark:border-cobalt-800 text-ink dark:text-white text-base leading-relaxed resize-none outline-none focus:border-cobalt-500 dark:focus:border-lime-400 transition-colors font-medium"
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    if (!isBusy) runTranslate(inputText)
                  }
                }}
              />
              {inputText && (
                <button
                  type="button"
                  onClick={() => setInputText('')}
                  className="absolute top-3 right-3 p-1.5 rounded-full bg-cobalt-100 dark:bg-cobalt-800 text-muted hover:text-ink dark:hover:text-white cursor-pointer"
                  title="Clear text"
                  aria-label="Clear text"
                >
                  <X size={14} />
                </button>
              )}
              <div className="absolute bottom-3 right-3 z-10">
                <MagneticMicButton compact={true} />
              </div>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            <Button
              variant="primary"
              size="lg"
              className="w-full font-bold text-base py-3.5"
              onClick={() => runTranslate(inputText)}
              disabled={isBusy || !inputText.trim()}
            >
              {isBusy ? (
                <>
                  <RefreshCw size={18} className="animate-spin" />
                  <span>Working…</span>
                </>
              ) : (
                <>
                  <Sparkles size={18} />
                  <span>Translate (↵ Enter)</span>
                </>
              )}
            </Button>
          </div>
        </div>

        {/* RESULT */}
        <div className="bg-surface dark:bg-cobalt-900 border-2 border-cobalt-200 dark:border-cobalt-700 rounded-3xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-cobalt-100 dark:border-cobalt-800 text-xs font-bold text-muted dark:text-cobalt-400 gap-2">
              <span className="flex items-center gap-1.5 text-cobalt-600 dark:text-lime-300">
                <Sparkles size={14} />
                <span>{translation?.dir === 'zh-en' ? 'ENGLISH TRANSLATION' : 'MANDARIN TRANSLATION'}</span>
              </span>
              {translation && (
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-lime-100 text-ink dark:bg-lime-400">
                  {translation.provider === 'http' ? 'Your endpoint' : 'Offline set'}
                </span>
              )}
            </div>

            <div className="py-5">
              {isLoading ? (
                <div className="space-y-3 py-4" aria-label="Translating">
                  <div className="skeleton h-8 w-3/4" />
                  <div className="skeleton h-12 w-full" />
                </div>
              ) : !translation ? (
                <div className="py-8 text-center">
                  <Languages size={40} className="mx-auto text-cobalt-300 dark:text-cobalt-700 mb-3" />
                  <p className="text-sm font-bold text-ink dark:text-white">No translation yet</p>
                  <p className="text-xs text-muted dark:text-cobalt-300 mt-1">
                    Type a phrase, tap a quick-pick, or use the microphone above.
                  </p>
                </div>
              ) : (
                <div>
                  {translation.dir === 'en-zh' ? (
                    <>
                      <div className="mb-2">
                        <InteractivePinyin
                          pinyin={translation.pinyin}
                          zh={translation.zh}
                          speed={settings.speed}
                        />
                      </div>
                      <div
                        className="zh font-black text-ink dark:text-white tracking-tight leading-tight select-text py-2"
                        style={{ fontSize: 'clamp(36px, 5.5vw, 54px)' }}
                        lang="zh-CN"
                      >
                        {translation.zh}
                      </div>
                      <div className="text-xs sm:text-sm text-muted dark:text-cobalt-300 italic mt-3 pt-3 border-t border-cobalt-100/70 dark:border-cobalt-800">
                        “{translation.en}”
                      </div>
                    </>
                  ) : (
                    <>
                      <div
                        className="font-display font-black text-ink dark:text-white tracking-tight leading-tight select-text py-2"
                        style={{ fontSize: 'clamp(32px, 4.6vw, 46px)' }}
                        lang="en"
                      >
                        {translation.en}
                      </div>
                      <div className="text-sm font-bold text-cobalt-600 dark:text-lime-300 mt-2">
                        {translation.pinyin}
                      </div>
                      <div className="zh text-xl font-bold text-muted dark:text-cobalt-300 mt-3 pt-3 border-t border-cobalt-100/70 dark:border-cobalt-800" lang="zh-CN">
                        {translation.zh}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Actions operate on the real result only. */}
          <div className="pt-4 border-t border-cobalt-100 dark:border-cobalt-800 flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              size="md"
              className="font-bold gap-2"
              disabled={!translation}
              onClick={() => speak({
                text: translation.dir === 'zh-en' ? translation.en : translation.zh,
                lang: translation.dir === 'zh-en' ? 'en-US' : 'zh-CN',
                rate: settings.speed,
              })}
            >
              <Volume2 size={16} />
              <span>Play Audio</span>
            </Button>

            <Button
              variant="secondary"
              size="md"
              className="gap-1.5"
              disabled={!translation}
              onClick={() => handleCopy(translation.dir === 'zh-en' ? translation.en : translation.zh)}
              title="Copy translated text"
            >
              <Copy size={15} />
              <span className="hidden sm:inline">Copy</span>
            </Button>

            <Button
              variant="secondary"
              size="md"
              disabled={!translation}
              onClick={handleBookmark}
              className={bookmarked ? 'border-cobalt-500 bg-cobalt-50 dark:bg-cobalt-800 text-cobalt-600 dark:text-lime-400' : ''}
              title="Save to phrasebook"
              aria-label="Save to phrasebook"
            >
              <Bookmark size={15} fill={bookmarked ? '#2457D6' : 'none'} />
            </Button>

            <Button
              variant="lime"
              size="md"
              className="ml-auto font-black gap-2 shadow-sm"
              disabled={!translation}
              onClick={() => setMerchantOpen(true)}
            >
              <Maximize2 size={16} />
              <span>Merchant View</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Real audio preview — in memory only; URL revoked on replace/unmount. */}
      {audioPreview && (
        <div className="p-4 rounded-2xl bg-surface dark:bg-cobalt-900 border border-cobalt-200 dark:border-cobalt-800 flex flex-col sm:flex-row items-start sm:items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-ink dark:text-white shrink-0">
            <Mic size={16} className="text-cobalt-600 dark:text-lime-300" />
            <span>Your recording · {formatDuration(audioPreview.durationMs)}</span>
          </div>
          <audio
            controls
            preload="metadata"
            src={audioPreview.url}
            className="w-full sm:flex-1 h-9"
            aria-label="Preview of the audio you recorded"
          />
          <button
            onClick={releaseAudioPreview}
            className="text-xs font-bold text-muted hover:text-danger cursor-pointer shrink-0"
          >
            Discard
          </button>
        </div>
      )}

      {/* Dedicated voice area with the same state as the compact button. */}
      <div className="p-6 rounded-3xl bg-surface dark:bg-cobalt-900 border border-cobalt-200 dark:border-cobalt-800 text-center space-y-4">
        <div>
          <h3 className="font-bold text-lg text-ink dark:text-white">Speak instead of typing</h3>
          <p className="text-xs text-muted dark:text-cobalt-300 mt-1 max-w-xl mx-auto">
            Tap once to start, tap again to stop. Your microphone is released as soon as recording ends.
            Audio stays in memory for this one request — it is never stored on a server by this app.
          </p>
        </div>
        <VoicePTTButton
          state={displayState}
          onToggle={handleMicToggle}
          elapsedMs={recorder.elapsedMs}
        />
        <p className="text-[11px] font-semibold text-muted dark:text-cobalt-400">
          Browser recording needs HTTPS or localhost.{' '}
          {sttProvider.id === 'http'
            ? 'Your audio is uploaded to the configured speech endpoint.'
            : sttProvider.id === 'browser'
            ? 'Speech recognition runs live in this browser while you speak.'
            : 'Transcription is not configured — recording still works, but no text will be invented.'}
        </p>
      </div>

      <SetupGuide />

      {merchantOpen && translation && (
        <MerchantModal
          translation={translation}
          onClose={() => setMerchantOpen(false)}
          speed={settings.speed}
        />
      )}
    </div>
  )
}

// ================================================================
// TAB 2: HISTORY VIEW (Date Grouped, Starred Filter, Offline)
// ================================================================
function HistoryView({ settings, showToast }) {

  const [history, setHistory] = useState(loadHistory)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all') // 'all' | 'starred'
  const [merchantItem, setMerchantItem] = useState(null)

  const filtered = history.filter(item => {
    const matchSearch =
      !search ||
      item.en.toLowerCase().includes(search.toLowerCase()) ||
      item.zh.includes(search) ||
      item.pinyin?.toLowerCase().includes(search.toLowerCase())
    const matchFilter = filter === 'all' || (filter === 'starred' && item.starred)
    return matchSearch && matchFilter
  })

  const groups = groupByDate(filtered)

  const toggleStar = (id) => {
    const updated = history.map(h => h.id === id ? { ...h, starred: !h.starred } : h)
    setHistory(updated)
    saveHistory(updated)
    showToast('Updated Starred status')
  }

  const deleteItem = (id) => {
    const updated = history.filter(h => h.id !== id)
    setHistory(updated)
    saveHistory(updated)
    showToast('Removed from history')
  }

  return (
    <div className="space-y-6">
      {/* Search & Filter Header */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="text"
            placeholder="Search saved translations, pinyin, or English..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-surface dark:bg-cobalt-900 border border-cobalt-200 dark:border-cobalt-800 text-ink dark:text-white text-sm outline-none focus:border-cobalt-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setFilter('all')}
            className={`chip ${filter === 'all' ? 'active' : ''}`}
          >
            All ({history.length})
          </button>
          <button
            onClick={() => setFilter('starred')}
            className={`chip ${filter === 'starred' ? 'active' : ''}`}
          >
            <Star size={13} fill={filter === 'starred' ? 'currentColor' : 'none'} />
            <span>Starred</span>
          </button>
        </div>
      </div>

      {/* Grouped History List */}
      {filtered.length === 0 ? (
        <div className="p-16 text-center rounded-3xl bg-surface dark:bg-cobalt-900 border border-cobalt-100 dark:border-cobalt-800">
          <History size={48} className="mx-auto text-cobalt-300 dark:text-cobalt-700 mb-3" />
          <h3 className="font-bold text-lg text-ink dark:text-white">
            {search ? 'No matching phrases found' : 'No translation history yet'}
          </h3>
          <p className="text-sm text-muted dark:text-cobalt-300 mt-1 max-w-sm mx-auto">
            {search ? 'Try clearing your search query' : 'Phrases translated in the Translate tab will automatically appear here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(groups).map(([dateLabel, items]) => (
            <div key={dateLabel} className="space-y-3">
              <div className="text-xs font-black tracking-wider uppercase text-muted dark:text-cobalt-400 px-1">
                {dateLabel} · {items.length} phrases
              </div>

              <div className="space-y-2.5">
                {items.map(item => (
                  <div
                    key={item.id}
                    className="p-4 rounded-2xl bg-surface dark:bg-cobalt-900 border border-cobalt-100 dark:border-cobalt-800 hover:border-cobalt-300 dark:hover:border-cobalt-700 transition-all shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="text-xs font-semibold text-muted dark:text-cobalt-300">
                        {item.en}
                      </div>
                      <div className="text-xs font-bold text-cobalt-600 dark:text-lime-300">
                        {item.pinyin}
                      </div>
                      <div className="zh text-xl font-black text-ink dark:text-white" lang="zh-CN">
                        {item.zh}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => speak({ text: item.zh, lang: 'zh-CN', rate: settings.speed })}
                        className="p-2 rounded-xl bg-cobalt-50 dark:bg-cobalt-800 text-cobalt-600 dark:text-white hover:bg-cobalt-100"
                        title="Play pronunciation"
                      >
                        <Volume2 size={16} />
                      </button>

                      <button
                        onClick={() => setMerchantItem(item)}
                        className="p-2 rounded-xl bg-lime-400 text-ink hover:bg-lime-300 font-bold"
                        title="Open Merchant View"
                      >
                        <Maximize2 size={16} />
                      </button>

                      <button
                        onClick={() => toggleStar(item.id)}
                        className="p-2 rounded-xl text-muted hover:text-cobalt-600 dark:hover:text-lime-400"
                        title="Star phrase"
                      >
                        <Star size={16} fill={item.starred ? '#5365F5' : 'none'} color={item.starred ? '#5365F5' : 'currentColor'} />
                      </button>

                      <button
                        onClick={() => deleteItem(item.id)}
                        className="p-2 rounded-xl text-muted hover:text-danger"
                        title="Delete phrase"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {merchantItem && (
        <MerchantModal
          translation={merchantItem}
          onClose={() => setMerchantItem(null)}
          speed={settings.speed}
        />
      )}
    </div>
  )
}

// ================================================================
// TAB 3: LEARN VIEW (Bento Flashcards, Streaks, Listen & repeat)
// ================================================================
function LearnView({ settings }) {
  const [flipped, setFlipped] = useState({})
  const [history] = useState(loadHistory)
  const [streak] = useState(() => touchStreak())

  // touchStreak() is idempotent: it records today's check-in once and returns
  // the stored streak on repeat calls, so it is safe as a lazy initializer.
  // Streaks are counted from real opens of this tab on this device.

  const toggleFlip = (id) => {
    setFlipped(f => ({ ...f, [id]: !f[id] }))
  }

  const starredCount = history.filter(h => h.starred).length

  return (
    <div className="space-y-6">
      {/* Check-in streak — counted from real opens of this tab */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-3xl bg-lime-400 text-ink shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-ink text-white flex items-center justify-center text-2xl">
            🔥
          </div>
          <div>
            <div className="font-display font-black text-2xl">
              {streak.count} {streak.count === 1 ? 'day' : 'days'} of practice
            </div>
            <div className="text-xs font-bold text-ink/80">
              Counted from your own check-ins on this device.
            </div>
          </div>
        </div>
        <div className="px-3.5 py-1.5 rounded-full bg-ink text-lime-400 text-xs font-extrabold uppercase tracking-wider">
          {streak.last ? 'Checked in today' : 'Start today'}
        </div>
      </div>

      {/* Progress stats — all read from real local data */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Saved phrases', val: history.length, icon: Bookmark, },
          { label: 'Starred', val: starredCount, icon: Star },
          { label: 'Check-ins', val: streak.count, icon: Flame },
        ].map((stat, i) => (
          <div key={i} className="p-4 rounded-2xl bg-surface dark:bg-cobalt-900 border border-border text-center shadow-xs">
            <stat.icon size={20} className="mx-auto mb-2 text-cobalt-600 dark:text-lime-400" />
            <div className="font-display font-black text-2xl text-ink dark:text-white">{stat.val}</div>
            <div className="text-[11px] font-bold text-muted uppercase mt-0.5">{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Scenario Flashcard Bento */}
      <div>
        <div className="text-xs font-black tracking-wider uppercase text-muted dark:text-cobalt-400 mb-3 px-1">
          Survival Flashcards (Tap card to flip)
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {FLASHCARDS.map(card => {
            const isFlipped = flipped[card.id]
            return (
              <div
                key={card.id}
                className="flashcard-container cursor-pointer select-none"
                onClick={() => toggleFlip(card.id)}
              >
                <div className={`flashcard-inner ${isFlipped ? 'flipped' : ''}`}>
                  {/* Front Card */}
                  <div className="flashcard-face bg-surface dark:bg-cobalt-900 border-2 border-cobalt-100 dark:border-cobalt-800 shadow-sm text-center">
                    <span className="text-4xl mb-1">{card.emoji}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-cobalt-50 dark:bg-cobalt-800 text-cobalt-600 dark:text-cobalt-300 text-[10px] font-extrabold uppercase">
                      {card.category}
                    </span>
                    <h4 className="text-lg font-bold text-ink dark:text-white mt-1">
                      {card.front}
                    </h4>
                    <span className="text-xs font-semibold text-muted dark:text-cobalt-400 mt-2 flex items-center gap-1">
                      <RotateCcw size={12} /> Tap to see Chinese
                    </span>
                  </div>

                  {/* Back Card */}
                  <div className="flashcard-face flashcard-back bg-cobalt-950 text-white border-2 border-cobalt-700 shadow-xl text-center">
                    <div className="zh font-black text-3xl text-lime-400" lang="zh-CN">
                      {card.back_zh}
                    </div>
                    <div className="text-base font-bold text-lime-300 mt-1">
                      {card.back_pinyin}
                    </div>
                    <div className="text-xs text-cobalt-200 mt-2 px-2 leading-relaxed">
                      {card.tip}
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        speak({ text: card.back_zh, lang: 'zh-CN', rate: settings.speed })
                      }}
                      className="mt-3 px-3 py-1 rounded-xl bg-cobalt-800 hover:bg-cobalt-700 text-xs font-bold flex items-center gap-1.5"
                    >
                      <Volume2 size={13} /> Play Sound
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Listen & repeat — real audio playback, no invented score */}
      <div className="p-6 rounded-3xl bg-surface dark:bg-cobalt-900 border border-cobalt-200 dark:border-cobalt-800 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h4 className="font-bold text-lg text-ink dark:text-white">Listen & repeat</h4>
            <p className="text-xs text-muted dark:text-cobalt-300 mt-0.5 max-w-md">
              Play the phrase, say it out loud, then play it again and compare. Microphone-based
              scoring is on the roadmap — this build does not score your voice.
            </p>
          </div>
          <Target size={24} className="shrink-0 text-cobalt-600 dark:text-lime-300" />
        </div>

        <div className="p-4 rounded-2xl bg-bg dark:bg-cobalt-950 border border-cobalt-100 dark:border-cobalt-800 text-center">
          <div className="zh text-2xl font-black text-ink dark:text-white" lang="zh-CN">
            你好，请问怎么走？
          </div>
          <div className="text-sm font-bold text-cobalt-600 dark:text-lime-300 mt-1">
            Nǐ hǎo, qǐngwèn zěnme zǒu?
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            variant="primary"
            size="lg"
            className="w-full font-bold"
            onClick={() => speak({ text: '你好，请问怎么走？', lang: 'zh-CN', rate: settings.speed })}
          >
            <Volume2 size={16} />
            <span>Play at {settings.speed}×</span>
          </Button>
          <Button
            variant="secondary"
            size="lg"
            className="w-full font-bold"
            onClick={() => speak({ text: '你好，请问怎么走？', lang: 'zh-CN', rate: 0.7 })}
          >
            <Volume2 size={16} />
            <span>Play slowly</span>
          </Button>
        </div>
        <p className="text-[11px] text-muted dark:text-cobalt-400">
          Real synthesis via {getTtsProvider().label}. No score is shown because none is measured.
        </p>
      </div>
    </div>
  )
}

// ================================================================
// TAB 4: SETTINGS VIEW (Speed, Gateway, Dark Mode, Mobile Preview)
// ================================================================
function SettingsView({ settings, onSettingsChange, darkMode, setDarkMode, showToast }) {
  const speedOptions = [0.8, 1.0, 1.2]

  const handleClearHistory = () => {
    if (window.confirm('Are you sure you want to clear your translation history?')) {
      saveHistory([])
      showToast('History cleared')
    }
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      {/* Speech Speed Card */}
      <div className="p-6 rounded-3xl bg-surface dark:bg-cobalt-900 border border-cobalt-100 dark:border-cobalt-800 shadow-sm space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cobalt-100 dark:bg-cobalt-800 flex items-center justify-center text-cobalt-600 dark:text-lime-300">
            <Volume2 size={20} />
          </div>
          <div>
            <h4 className="font-bold text-base text-ink dark:text-white">Speech Playback Speed</h4>
            <p className="text-xs text-muted dark:text-cobalt-400">Controls TTS rate for study or fast conversation</p>
          </div>
        </div>

        <div className="flex gap-2">
          {speedOptions.map(s => (
            <button
              key={s}
              onClick={() => onSettingsChange({ ...settings, speed: s })}
              className={`flex-1 py-2.5 rounded-xl font-bold text-sm transition-all cursor-pointer ${
                settings.speed === s
                  ? 'bg-cobalt-600 text-white shadow-md'
                  : 'bg-bg dark:bg-cobalt-950 text-muted dark:text-cobalt-300 hover:text-ink'
              }`}
            >
              {s}×
            </button>
          ))}
        </div>

        <input
          type="range"
          min="0.6"
          max="1.4"
          step="0.1"
          value={settings.speed}
          onChange={e => onSettingsChange({ ...settings, speed: parseFloat(e.target.value) })}
          className="w-full"
        />
        <div className="flex justify-between text-xs font-semibold text-muted">
          <span>0.6× Slow (Study)</span>
          <span className="font-bold text-cobalt-600 dark:text-lime-300">{settings.speed}× Current</span>
          <span>1.4× Fast (Native)</span>
        </div>
      </div>

      {/* Real provider status — replacing the old "gateway picker" that could
          never connect anything. These values come from the compiled config. */}
      <div className="p-6 rounded-3xl bg-surface dark:bg-cobalt-900 border border-cobalt-100 dark:border-cobalt-800 shadow-sm space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-lime-100 dark:bg-lime-400/20 flex items-center justify-center text-ink dark:text-lime-300">
            <Languages size={20} />
          </div>
          <div>
            <h4 className="font-bold text-base text-ink dark:text-white">Providers</h4>
            <p className="text-xs text-muted dark:text-cobalt-400">What this build actually uses</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {Object.entries(getProviderStatus()).map(([key, p]) => (
            <div key={key} className="p-3 rounded-2xl bg-bg dark:bg-cobalt-950 border border-cobalt-100 dark:border-cobalt-800">
              <div className="text-[10px] font-black uppercase tracking-wider text-muted dark:text-cobalt-400">{key}</div>
              <div className={`text-xs font-black mt-0.5 ${p.configured ? 'text-cobalt-600 dark:text-lime-300' : 'text-ink dark:text-white'}`}>
                {p.configured ? 'Endpoint connected' : 'On-device / fallback'}
              </div>
              <div className="text-[11px] text-muted dark:text-cobalt-300 mt-1 leading-snug">{p.label}</div>
            </div>
          ))}
        </div>

        <p className="text-xs leading-relaxed text-muted dark:text-cobalt-400">
          Provider endpoints are set at build time, so a picker here would not connect anything.
          No API keys are stored in the browser — see the setup guide below.
        </p>
      </div>

      <SetupGuide defaultOpen />

      {/* Theme & Preview Mode */}
      <div className="p-6 rounded-3xl bg-surface dark:bg-cobalt-900 border border-cobalt-100 dark:border-cobalt-800 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="font-bold text-sm text-ink dark:text-white">Dark Mode (Cobalt 950)</h4>
            <p className="text-xs text-muted dark:text-cobalt-400">High contrast dark theme for low light environments</p>
          </div>
          <button
            onClick={() => setDarkMode(!darkMode)}
            className="p-2.5 rounded-xl bg-cobalt-100 dark:bg-cobalt-800 text-cobalt-700 dark:text-lime-300"
          >
            {darkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-cobalt-100 dark:border-cobalt-800">
          <div>
            <h4 className="font-bold text-sm text-ink dark:text-white">Clear History</h4>
            <p className="text-xs text-muted dark:text-cobalt-400">Erase all saved phrases stored in browser memory</p>
          </div>
          <Button variant="danger" size="sm" onClick={handleClearHistory}>
            Clear Data
          </Button>
        </div>
      </div>
    </div>
  )
}

// ================================================================
// MAIN TRANSLATOR APP CONTAINER (Sidebar + Floating Nav)
// ================================================================
export function TranslatorApp({ darkMode, setDarkMode }) {
  const [activeTab, setActiveTab] = useState('translate')
  const [settings, setSettings] = useState(loadSettings)
  const [online, setOnline] = useState(() => navigator.onLine)
  const [toast, setToast] = useState(null)
  const toastTimerRef = useRef(null)

  const showToast = useCallback((msg) => {
    setToast(msg)
    clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToast(null), 2500)
  }, [])

  useEffect(() => {
    saveSettings(settings)
  }, [settings])

  // Real connectivity status
  useEffect(() => {
    const goOnline = () => setOnline(true)
    const goOffline = () => setOnline(false)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  const TABS = [
    { id: 'translate', label: 'Translate', icon: Languages },
    { id: 'history', label: 'History', icon: History },
    { id: 'learn', label: 'Learn', icon: BookOpen },
    { id: 'settings', label: 'Settings', icon: Settings },
  ]

  return (
    <div className="min-h-screen bg-bg text-ink dark:bg-cobalt-950 dark:text-white transition-colors duration-200">
      {/* ── Top Header Bar ── */}
      <header className="sticky top-0 z-40 w-full nav-glass border-b border-cobalt-100/60 dark:border-cobalt-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          {/* Logo & Home Link */}
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2 group" aria-label="YupBuddy home">
              <Logo size={32} tagline={false} invert />
            </Link>

            <span className="text-white/50 font-bold hidden sm:inline">/</span>
            <Link to="/" className="text-xs font-bold text-white/85 hover:text-lime-300 hidden sm:flex items-center gap-1">
              <Home size={13} />
              <span>Landing</span>
            </Link>
          </div>

          {/* Right Header Status Chip + Theme Toggle */}
          <div className="flex items-center gap-3">
            <StatusBadge online={online} />

            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-xl text-white/85 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun size={18} className="text-lime-300" /> : <Moon size={18} />}
            </button>
          </div>
        </div>
      </header>

      {/* ── Main Content Area with Desktop Sidebar & Mobile Floating Pill ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
        <div className="flex flex-col lg:flex-row items-start gap-8">
          {/* DESKTOP SIDEBAR NAV (≥ 1024px) */}
          <aside className="hidden lg:flex flex-col gap-2 w-64 shrink-0 sticky top-24">
            <div className="p-3 rounded-3xl bg-surface dark:bg-cobalt-900 border border-cobalt-100 dark:border-cobalt-800 shadow-sm space-y-1">
              {TABS.map(tab => {
                const isActive = activeTab === tab.id
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`w-full px-4 py-3 rounded-2xl font-bold text-sm flex items-center gap-3 transition-all cursor-pointer ${
                      isActive
                        ? 'bg-cobalt-600 text-white shadow-md'
                        : 'text-muted dark:text-cobalt-300 hover:bg-cobalt-50 dark:hover:bg-cobalt-800 hover:text-ink'
                    }`}
                  >
                    <tab.icon size={18} className={isActive ? 'text-lime-300' : ''} />
                    <span>{tab.label}</span>
                    {isActive && (
                      <span className="w-2 h-2 rounded-full bg-lime-400 ml-auto" />
                    )}
                  </button>
                )
              })}
            </div>

            {/* Quick Survival Tip Card */}
            <div className="p-4 rounded-3xl bg-lime-400 text-ink shadow-sm space-y-2 mt-2">
              <div className="flex items-center gap-1.5 font-bold text-xs">
                <Flame size={16} />
                <span>China Survival Tip</span>
              </div>
              <p className="text-xs font-medium leading-relaxed">
                Flip phone into <strong>Merchant View</strong> whenever ordering in noisy wet markets or street stalls.
              </p>
            </div>
          </aside>

          {/* MAIN TAB CONTENT CONTAINER */}
          <main className="flex-1 w-full pb-24 lg:pb-12 min-w-0">
            {activeTab === 'translate' && <TranslateView settings={settings} showToast={showToast} />}
            {activeTab === 'history' && <HistoryView settings={settings} showToast={showToast} />}
            {activeTab === 'learn' && <LearnView settings={settings} />}
            {activeTab === 'settings' && (
              <SettingsView
                settings={settings}
                onSettingsChange={setSettings}
                darkMode={darkMode}
                setDarkMode={setDarkMode}
                showToast={showToast}
              />
            )}
          </main>
        </div>
      </div>

      {/* ── MOBILE FLOATING BOTTOM NAV (< 1024px) ── */}
      <nav className="lg:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md nav-glass rounded-full p-2 border border-cobalt-200 dark:border-cobalt-700 shadow-xl flex items-center justify-around safe-bottom">
        {TABS.map(tab => {
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className="relative py-2 px-3 rounded-full flex flex-col items-center gap-0.5 text-[11px] font-bold cursor-pointer transition-colors"
            >
              {isActive && (
                <motion.div
                  layoutId="activeTabMobile"
                  className="absolute inset-0 bg-lime-400 rounded-full -z-10 shadow-sm"
                  transition={{ type: 'spring', stiffness: 450, damping: 30 }}
                />
              )}
              <tab.icon
                size={18}
                className={isActive ? 'text-ink font-black' : 'text-white/85'}
              />
              <span className={isActive ? 'text-ink font-black' : 'text-white/85'}>
                {tab.label}
              </span>
            </button>
          )
        })}
      </nav>

      {/* Toast Feedback */}
      {toast && <div className="toast-pill">{toast}</div>}
    </div>
  )
}
