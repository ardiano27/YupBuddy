/* ============================================================
   Translation providers.

   1. 'http'    — VITE_TRANSLATE_ENDPOINT is set: text is sent to your
                  backend (Tencent Cloud TMT, Baidu, Aliyun, Youdao…).
   2. 'offline' — the built-in phrase set bundled with the app. Real
                  dictionary lookups over real phrase data, but only
                  covers what it contains: when nothing matches, the
                  result is honestly reported as "no match" instead of
                  a fabricated sentence.

   Contract for VITE_TRANSLATE_ENDPOINT (see docs/PROVIDERS.md):
     POST <endpoint>
     { "text": "...", "source": "en"|"zh", "target": "zh"|"en" }
     200 { "translation": "...", "pinyin": "..." }   // pinyin optional
   ============================================================ */

import { QUICK_TRANSLATIONS, SCENARIOS } from '../data.js'
import { providerEndpoints } from './config.js'

export class TranslationError extends Error {
  constructor(code, message, { status = 0 } = {}) {
    super(message)
    this.name = 'TranslationError'
    this.code = code
    this.status = status
  }
}

export function getTranslateProvider() {
  if (providerEndpoints.translate) {
    return { id: 'http', label: 'Custom translation endpoint', configured: true }
  }
  return {
    id: 'offline',
    label: 'Offline phrase set',
    detail: `${OFFLINE_PHRASE_COUNT} built-in phrases, matched on device`,
    configured: false,
  }
}

const normalize = (s) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[.!?。！？,，、;；:：'"“”]/g, '')

export const OFFLINE_PHRASE_COUNT = Object.keys(QUICK_TRANSLATIONS).length + SCENARIOS.length

/* ------------------------------------------------------------
   Offline matching — real lookups, no random fallbacks.
   Returns { text, pinyin } or null when the phrase set has no match.
   ------------------------------------------------------------ */
function matchOffline(text, dir) {
  const t = text.trim()
  const nt = normalize(text)

  if (dir === 'zh-en') {
    for (const s of SCENARIOS) {
      if (s.zh === t || (t.length >= 4 && (t.includes(s.zh) || s.zh.includes(t)))) {
        return { text: s.en, pinyin: s.pinyin }
      }
    }
    for (const [en, v] of Object.entries(QUICK_TRANSLATIONS)) {
      if (t === v.zh || (t.length >= 2 && t.includes(v.zh))) {
        const phrase = en.charAt(0).toUpperCase() + en.slice(1)
        return { text: phrase, pinyin: v.pinyin }
      }
    }
    return null
  }

  // en → zh
  for (const [k, v] of Object.entries(QUICK_TRANSLATIONS)) {
    if (nt.includes(normalize(k))) return { text: v.zh, pinyin: v.pinyin }
  }
  for (const s of SCENARIOS) {
    const ns = normalize(s.en)
    if (nt === ns) return { text: s.zh, pinyin: s.pinyin }
    if (nt.length >= 8 && (ns.includes(nt) || ns.startsWith(nt))) return { text: s.zh, pinyin: s.pinyin }
    if (nt.length >= 12 && ns.startsWith(nt.slice(0, 12))) return { text: s.zh, pinyin: s.pinyin }
    if (nt.length >= 8 && nt.includes(ns)) return { text: s.zh, pinyin: s.pinyin }
  }
  return null
}

/* ------------------------------------------------------------
   translate() — the single entry point used by the UI.
   ------------------------------------------------------------ */
export async function translate({ text, from = 'en', to = 'zh' }) {
  const t = (text || '').trim()
  if (!t) {
    throw new TranslationError('empty', 'Nothing to translate — type or record something first.')
  }
  const dir = from === 'zh' ? 'zh-en' : 'en-zh'

  if (providerEndpoints.translate) {
    let res
    try {
      res = await fetch(providerEndpoints.translate, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: t, source: from, target: to }),
      })
    } catch {
      throw new TranslationError('network', 'Could not reach the translation endpoint.')
    }
    if (!res.ok) {
      throw new TranslationError('http', `Translation failed (HTTP ${res.status}).`, { status: res.status })
    }
    const data = await res.json().catch(() => null)
    const out = typeof data?.translation === 'string' ? data.translation.trim() : ''
    if (!out) {
      throw new TranslationError('empty-result', 'The translation endpoint returned an empty result.')
    }
    return {
      ok: true,
      matched: true,
      dir,
      text: out,
      pinyin: typeof data?.pinyin === 'string' ? data.pinyin : '',
      provider: 'http',
    }
  }

  const hit = matchOffline(t, dir)
  if (!hit) {
    return { ok: true, matched: false, dir, text: '', pinyin: '', provider: 'offline' }
  }
  return { ok: true, matched: true, dir, text: hit.text, pinyin: hit.pinyin, provider: 'offline' }
}
