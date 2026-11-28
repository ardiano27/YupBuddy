import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  ArrowRight, ChevronDown, Menu, X, Sun, Moon, Mic, Type, Languages,
  Volume2, Maximize2, History, BookOpen,
} from 'lucide-react'
import { Button } from './ui/Button'
import { Logo } from './ui/Logo'
import { InteractivePinyin } from './InteractivePinyin'
import { speak } from '../services/tts.js'
import { CONTEXT_SCENARIOS, SHIPPED_FEATURES, UPCOMING, FAQS } from '../data'

const YEAR = new Date().getFullYear()
const HERO_PHRASE = CONTEXT_SCENARIOS[0]

const PIPELINE = [
  'Voice input',
  'Recognition',
  'Pinyin',
  'Chinese',
  'Audio out',
]

const NAV_LINKS = [
  { href: '#product', label: 'Product' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#features', label: 'Features' },
  { href: '#faq', label: 'FAQ' },
]

const FEATURE_ICONS = { mic: Mic, type: Type, languages: Languages, volume: Volume2, maximize: Maximize2, history: History, book: BookOpen }

/* Small scroll-in used across the page. Subtle, once only, disabled by MotionConfig. */
function Reveal({ children, delay = 0, className = '' }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.5, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  )
}

function SectionHead({ eyebrow, title, body, className = '' }) {
  return (
    <Reveal className={className}>
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-4 font-display text-[clamp(1.85rem,3.4vw,2.9rem)] font-extrabold leading-[1.08] tracking-tight text-ink dark:text-white">
        {title}
      </h2>
      {body && <p className="mt-4 max-w-2xl text-[1.0625rem] leading-relaxed text-muted">{body}</p>}
    </Reveal>
  )
}

/* ───────────────────────── Navigation ───────────────────────── */
function SiteHeader({ darkMode, setDarkMode }) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border nav-glass">
      <div className="shell flex h-16 items-center justify-between gap-4 md:h-[4.5rem]">
        <Link to="/" aria-label="YupBuddy home" className="shrink-0">
          <Logo size={34} invert />
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="text-sm font-semibold text-white/85 transition-colors hover:text-lime-300"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setDarkMode(!darkMode)}
            className="rounded-xl p-2 text-white/85 transition-colors hover:bg-white/10 hover:text-white"
            aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            aria-pressed={darkMode}
            title={darkMode ? 'Light theme' : 'Dark theme'}
          >
            {darkMode ? <Sun size={19} /> : <Moon size={19} />}
          </button>

          <Link to="/app" className="hidden sm:block">
            <Button variant="primary" size="md" className="font-bold">
              Open translator
              <ArrowRight size={16} />
            </Button>
          </Link>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="rounded-xl p-2 text-white transition-colors hover:bg-white/10 md:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {open && (
        <div id="mobile-menu" className="border-t border-white/15 bg-cobalt-900 md:hidden">
          <nav aria-label="Mobile" className="shell flex flex-col py-2">
            {NAV_LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="border-b border-white/10 py-3.5 text-base font-semibold text-white last:border-0"
              >
                {l.label}
              </a>
            ))}
            <Link to="/app" onClick={() => setOpen(false)} className="py-3.5">
              <Button variant="primary" size="lg" className="w-full font-bold">
                Open translator
                <ArrowRight size={16} />
              </Button>
            </Link>
          </nav>
        </div>
      )}
    </header>
  )
}

/* ───────────────────────── Hero ───────────────────────── */
function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-border dot-grid">
      <div className="shell grid items-start gap-12 pb-16 pt-12 md:pt-16 lg:grid-cols-12 lg:gap-12 lg:pb-24">
        {/* Copy */}
        <div className="lg:col-span-6 lg:pt-6">
          <Reveal>
            <p className="eyebrow">English ⇄ 普通话 · built for life in China</p>
          </Reveal>

          <Reveal delay={0.06}>
            <h1 className="mt-5 font-display text-[clamp(2.5rem,6vw,4rem)] font-extrabold leading-[1.03] tracking-tight text-ink dark:text-white">
              Speak freely.
              <br />
              <span className="marker">Understand everything.</span>
            </h1>
          </Reveal>

          <Reveal delay={0.12}>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
              A language companion for international students, travellers and foreigners in China.
              Tap to record, read the pinyin, hear the tone — or turn your phone into a screen the
              person in front of you can actually read.
            </p>
          </Reveal>

          <Reveal delay={0.18}>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link to="/app" className="sm:w-auto">
                <Button variant="primary" size="lg" className="w-full font-bold sm:w-auto">
                  Open the translator
                  <ArrowRight size={17} />
                </Button>
              </Link>
              <a href="#how-it-works" className="sm:w-auto">
                <Button variant="secondary" size="lg" className="w-full font-semibold sm:w-auto">
                  See how it works
                </Button>
              </a>
            </div>
          </Reveal>

          <Reveal delay={0.24}>
            <ul className="mt-9 grid gap-2.5 text-sm font-semibold text-muted sm:grid-cols-2">
              {[
                'Nothing to install — runs in your browser',
                'Your history stays on this device',
                'Tone-marked pinyin on every result',
                'One tap to a full-screen show-me screen',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="mt-[7px] h-2 w-2 shrink-0 rounded-[2px] bg-lime-400" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>

        {/* Product preview */}
        <Reveal delay={0.15} className="lg:col-span-6">
          <figure className="relative">
            <figcaption className="sr-only">
              A YupBuddy translation result: the English sentence you said, tone-marked pinyin, and
              the Simplified Chinese characters, with audio and Merchant View actions.
            </figcaption>

            <div className="rounded-[26px] border border-border bg-surface shadow-[0_40px_70px_-45px_rgba(16,38,74,0.45)]">
              <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
                <span className="eyebrow">Voice → pinyin → Chinese</span>
                <span className="rounded-full border border-border px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-muted">
                  Bundled example
                </span>
              </div>

              <div className="px-5 py-6 sm:px-6">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-muted">
                  You said
                </p>
                <p className="mt-2 text-[1.05rem] font-semibold leading-snug text-ink dark:text-white">
                  “{HERO_PHRASE.en}”
                </p>

                <div className="mt-4">
                  <InteractivePinyin pinyin={HERO_PHRASE.pinyin} speed={1} />
                </div>

                <p
                  className="zh mt-4 text-[clamp(1.45rem,3vw,2.05rem)] font-black leading-tight text-ink dark:text-white"
                  lang="zh-CN"
                >
                  {HERO_PHRASE.zh}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-border px-5 py-4 sm:px-6">
                <button
                  type="button"
                  onClick={() => speak({ text: HERO_PHRASE.zh, lang: 'zh-CN' })}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-cobalt-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-cobalt-700"
                >
                  <Volume2 size={14} />
                  Play audio
                </button>
                <Link
                  to="/app"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-lime-400 px-3 py-1.5 text-xs font-bold text-ink transition-colors hover:bg-lime-300"
                >
                  <Maximize2 size={14} />
                  Merchant view
                </Link>
                <span className="ml-auto hidden text-[11px] font-semibold text-muted sm:inline">
                  Tap any syllable to hear it
                </span>
              </div>
            </div>

            {/* Merchant View card, stepped off-axis */}
            <div
              className="mt-5 w-full rounded-3xl border border-ink/10 bg-ink px-5 py-4 sm:w-[88%] lg:w-[76%] lg:-translate-x-6"
              aria-hidden="true"
            >
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-lime-400">
                Merchant view
              </p>
              <p className="zh mt-2 text-3xl font-black text-white" lang="zh-CN">
                打包带走
              </p>
              <p className="mt-1 text-xs font-semibold text-white/70">
                Dǎbāo dài zǒu · “takeaway, please”
              </p>
            </div>
            {/* The real path a phrase takes — no invented results. */}
            <ol
              className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-2"
              aria-label="How a phrase travels through YupBuddy"
            >
              {PIPELINE.map((step, i) => (
                <li key={step} className="flex items-center gap-2">
                  <span className="rounded-full border border-border bg-surface px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-muted">
                    {step}
                  </span>
                  {i < PIPELINE.length - 1 && (
                    <ArrowRight size={12} className="text-cobalt-600 dark:text-lime-400" aria-hidden="true" />
                  )}
                </li>
              ))}
            </ol>
            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              Recognition needs a browser speech engine or a configured endpoint — the app never
              substitutes a simulated transcript.
            </p>
          </figure>
        </Reveal>
      </div>
    </section>
  )
}

/* ───────────────────────── Everyday context ───────────────────────── */
function ContextSection() {
  return (
    <section id="why" className="border-b border-border py-20 md:py-28">
      <div className="shell grid gap-10 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-5">
          <Reveal>
            <p className="eyebrow">The everyday problem</p>
            <h2 className="mt-4 font-display text-[clamp(1.85rem,3.4vw,2.9rem)] font-extrabold leading-[1.08] tracking-tight text-ink dark:text-white">
              You don’t need a dissertation. You need four sentences at the counter.
            </h2>
            <p className="mt-5 leading-relaxed text-muted">
              Nobody stalls because Mandarin is hard. They stall because the moment is loud, fast and
              happening now — a queue behind you, a driver who wants an address, a receptionist
              asking the same thing for the third time.
            </p>
            <p className="mt-4 leading-relaxed text-muted">
              YupBuddy is built for those twenty seconds: get the words out, get them read, and get
              on with your day.
            </p>
          </Reveal>
        </div>

        <ol className="border-t border-border lg:col-span-7">
          {CONTEXT_SCENARIOS.map((s, i) => (
            <li key={s.id} className="border-b border-border py-6">
              <Reveal delay={i * 0.05}>
                <div className="grid gap-3 sm:grid-cols-[3rem_1fr] sm:gap-6">
                  <span className="font-display text-sm font-extrabold tabular-nums text-cobalt-600 dark:text-lime-400">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-muted">
                      {s.label}
                    </p>
                    <p className="mt-2 text-base font-semibold leading-snug text-ink dark:text-white sm:text-lg">
                      {s.en}
                    </p>
                    <p className="zh mt-3 text-xl font-black leading-snug text-ink dark:text-white sm:text-2xl" lang="zh-CN">
                      {s.zh}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-cobalt-600 dark:text-lime-300">
                      {s.pinyin}
                    </p>
                  </div>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* ───────────────────────── Product experience ───────────────────────── */
function ProductSection() {
  return (
    <section id="product" className="border-b border-border bg-surface py-20 md:py-28">
      <div className="shell">
        <SectionHead
          eyebrow="Inside the product"
          title="Two ways to say it. One screen that keeps up."
          body="Speak or type. YupBuddy returns the characters, the tone-marked pinyin, and audio you can
          play out loud — then, when the other person needs to read it, flips into a full-screen
          phrase."
        />

        <div className="mt-12 grid gap-6 lg:grid-cols-12">
          {/* Voice */}
          <Reveal className="lg:col-span-7">
            <div className="flex h-full flex-col justify-between rounded-[26px] bg-cobalt-600 p-7 text-white sm:p-9">
              <div>
                <p className="eyebrow eyebrow-acid">Voice translation</p>
                <h3 className="mt-3 font-display text-2xl font-extrabold sm:text-3xl">
                  Tap, speak, tap again.
                </h3>
                <p className="mt-3 max-w-lg leading-relaxed text-white/80">
                  MediaRecorder captures real audio in English or Mandarin, the microphone is released
                  the moment you stop, and you can preview what was captured. Recognition runs through
                  your configured endpoint or the browser recognizer; if neither is available the app
                  says so — it never invents a transcript.
                </p>
              </div>

              <div
                className="mt-8 flex items-center gap-5 rounded-2xl bg-cobalt-950/60 p-5"
                aria-hidden="true"
              >
                <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-lime-400 text-ink">
                  <Mic size={26} />
                </span>
                <div>
                  <div className="flex items-end gap-[3px]">
                    {[10, 22, 14, 28, 18, 26, 12, 20, 8, 16, 24, 11].map((h, i) => (
                      <span
                        key={i}
                        className="w-[3px] rounded-full bg-lime-400/90"
                        style={{ height: `${h}px` }}
                      />
                    ))}
                  </div>
                  <p className="mt-3 text-xs font-bold uppercase tracking-[0.14em] text-white/60">
                    Tap to record · tap to stop · mic released
                  </p>
                </div>
              </div>
            </div>
          </Reveal>

          {/* Text */}
          <Reveal delay={0.08} className="lg:col-span-5">
            <div className="flex h-full flex-col rounded-[26px] border border-border bg-bg p-7 sm:p-9">
              <p className="eyebrow">Text translation</p>
              <h3 className="mt-3 font-display text-2xl font-extrabold text-ink dark:text-white">
                When it’s too loud to talk.
              </h3>
              <p className="mt-3 leading-relaxed text-muted">
                Type it, hit Enter, and read the pinyin back — syllable by syllable, tap to hear each
                one. Useful on a laptop in a lecture hall or when your hands are full.
              </p>

              <div className="mt-6 rounded-2xl border border-border bg-surface p-4" aria-hidden="true">
                <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-[0.14em] text-muted">
                  <span>English input</span>
                  <span>↵ Enter</span>
                </div>
                <p className="mt-2 text-sm font-semibold text-ink dark:text-white">
                  Where is the nearest ATM?
                </p>
                <div className="mt-4 border-t border-border pt-3">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-cobalt-600 dark:text-lime-400">
                    Mandarin
                  </p>
                  <p className="zh mt-1.5 text-xl font-black text-ink dark:text-white" lang="zh-CN">
                    最近的ATM在哪里？
                  </p>
                  <p className="mt-1 text-sm font-semibold text-cobalt-600 dark:text-lime-300">
                    Zuìjìn de ATM zài nǎlǐ?
                  </p>
                </div>
              </div>
            </div>
          </Reveal>
        </div>

        {/* Merchant View band */}
        <Reveal delay={0.05}>
          <div className="mt-6 grid overflow-hidden rounded-[28px] bg-lime-400 text-ink lg:grid-cols-2">
            <div className="p-8 sm:p-10 lg:p-12">
              <span className="inline-flex items-center gap-2 rounded-full bg-ink px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-white">
                <Maximize2 size={13} />
                Merchant view
              </span>
              <h3 className="mt-5 font-display text-[clamp(1.7rem,3vw,2.5rem)] font-extrabold leading-[1.1]">
                Hand over the screen instead of repeating yourself.
              </h3>
              <p className="mt-4 max-w-md leading-relaxed text-ink/75">
                One tap fills the display with the phrase in very large, high-contrast type — sized
                for reading across a counter, through a taxi partition, or from a few metres away —
                and tries to keep the screen awake while it’s open.
              </p>
              <Link to="/app" className="mt-7 inline-block">
                <Button variant="primary" size="lg" className="font-bold">
                  Try it in the app
                  <ArrowRight size={16} />
                </Button>
              </Link>
            </div>

            <div className="flex items-center justify-center bg-ink p-8 sm:p-10" aria-hidden="true">
              <div className="w-full max-w-[280px] rounded-[28px] border border-white/15 p-5 text-center">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-lime-400">
                  Show screen
                </p>
                <p className="zh mt-6 text-[3.4rem] font-black leading-none text-lime-400" lang="zh-CN">
                  打包带走
                </p>
                <p className="mt-4 text-lg font-bold text-white">Dǎbāo dài zǒu</p>
                <p className="mt-1 text-sm italic text-white/50">“Takeaway please”</p>
                <div className="mt-6 inline-flex items-center gap-2 rounded-xl bg-lime-400 px-4 py-2 text-xs font-bold text-ink">
                  <Volume2 size={14} />
                  Play out loud
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

/* ───────────────────────── Features ───────────────────────── */
function FeaturesSection() {
  return (
    <section id="features" className="border-b border-border py-20 md:py-28">
      <div className="shell grid gap-10 lg:grid-cols-12 lg:gap-14">
        <div className="lg:col-span-4">
          <Reveal>
            <div className="lg:sticky lg:top-28">
              <p className="eyebrow">What’s inside</p>
              <h2 className="mt-4 font-display text-[clamp(1.85rem,3.4vw,2.9rem)] font-extrabold leading-[1.08] tracking-tight text-ink dark:text-white">
                Everything you need at the counter. Nothing you don’t.
              </h2>
              <p className="mt-4 leading-relaxed text-muted">
                These are the pieces that ship in today’s build — no feature is listed here that
                doesn’t work in the app.
              </p>

              <div className="mt-8 rounded-3xl border border-border bg-surface p-6">
                <p className="eyebrow">On the roadmap</p>
                <ul className="mt-3 space-y-2.5">
                  {UPCOMING.map((item) => (
                    <li key={item} className="flex gap-3 text-sm leading-snug text-muted">
                      <span className="mt-[9px] h-[2px] w-3.5 shrink-0 rounded bg-lime-500" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Reveal>
        </div>

        <ul className="border-t border-border lg:col-span-8">
          {SHIPPED_FEATURES.map((f, i) => {
            const Icon = FEATURE_ICONS[f.icon] || Mic
            return (
              <li key={f.id} className="border-b border-border">
                <Reveal delay={Math.min(i * 0.04, 0.2)}>
                  <div className="group flex gap-4 py-6 sm:gap-6 sm:py-7">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-border bg-surface text-cobalt-600 transition-colors group-hover:border-cobalt-500 group-hover:bg-cobalt-600 group-hover:text-white dark:text-lime-400 dark:group-hover:bg-lime-400 dark:group-hover:text-ink">
                      <Icon size={19} />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-lg font-bold text-ink dark:text-white sm:text-xl">{f.title}</h3>
                      <p className="mt-1.5 leading-relaxed text-muted">{f.desc}</p>
                    </div>
                  </div>
                </Reveal>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

/* ───────────────────────── How it works ───────────────────────── */
function HowItWorks() {
  const steps = [
    {
      title: 'Say it or type it',
      body: 'Pick your direction, tap the mic once to start and again to stop — or just type. Recording is real audio; nothing is captured in the background.',
    },
    {
      title: 'Read the pinyin, hear the tone',
      body: 'You get tone-marked pinyin and the characters together. Tap any syllable to hear it alone, or play the whole line out loud.',
    },
    {
      title: 'Show the screen',
      body: 'Flip into Merchant View and hold the phone up. The phrase fills the display so nobody has to squint or ask you to repeat it.',
    },
  ]

  return (
    <section id="how-it-works" className="border-b border-border bg-surface py-20 md:py-28">
      <div className="shell">
        <SectionHead
          eyebrow="How it works"
          title="Three moves, about three seconds."
          body="The whole loop is designed for the middle of a conversation — nothing to configure while someone waits on you."
        />

        <ol className="mt-12 grid gap-8 md:grid-cols-3 md:gap-10">
          {steps.map((s, i) => (
            <li key={s.title} className="relative border-t border-border pt-7 md:pr-6">
              <span
                className="absolute -top-[7px] left-0 h-3.5 w-3.5 rounded-full bg-lime-400 ring-4 ring-surface"
                aria-hidden="true"
              />
              <span className="text-xs font-extrabold uppercase tracking-[0.16em] text-cobalt-600 dark:text-lime-400">
                Step {String(i + 1).padStart(2, '0')}
              </span>
              <h3 className="mt-2.5 font-display text-xl font-extrabold text-ink dark:text-white sm:text-2xl">
                {s.title}
              </h3>
              <p className="mt-2.5 leading-relaxed text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* ───────────────────────── FAQ ───────────────────────── */
function FaqSection() {
  const [openFaq, setOpenFaq] = useState(0)

  return (
    <section id="faq" className="border-b border-border py-20 md:py-28">
      <div className="shell">
        <SectionHead
          eyebrow="Questions"
          title="Straight answers."
          body="Including the parts that are still in progress."
        />

        <div className="mx-auto mt-10 max-w-3xl">
          {FAQS.map((faq, i) => {
            const isOpen = openFaq === i
            return (
              <div key={faq.q} className="border-b border-border first:border-t">
                <h3>
                  <button
                    type="button"
                    id={`faq-btn-${i}`}
                    aria-expanded={isOpen}
                    aria-controls={`faq-panel-${i}`}
                    onClick={() => setOpenFaq(isOpen ? null : i)}
                    className="flex w-full cursor-pointer items-center justify-between gap-6 py-5 text-left"
                  >
                    <span className="font-display text-lg font-bold text-ink dark:text-white sm:text-xl">
                      {faq.q}
                    </span>
                    <ChevronDown
                      size={20}
                      className={`shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-cobalt-600 dark:text-lime-400' : 'text-muted'
                      }`}
                    />
                  </button>
                </h3>
                <div
                  id={`faq-panel-${i}`}
                  role="region"
                  aria-labelledby={`faq-btn-${i}`}
                  hidden={!isOpen}
                  className="pb-6 pr-4 text-[0.975rem] leading-relaxed text-muted sm:pr-10"
                >
                  {faq.a}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/* ───────────────────────── Closing CTA ───────────────────────── */
function FinalCta() {
  return (
    <section className="relative overflow-hidden bg-cobalt-900 dot-grid-dark">
      <div className="shell grid items-center gap-10 py-20 md:py-28 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Reveal>
            <p className="eyebrow eyebrow-acid">No sign-up · nothing to install</p>
            <h2 className="mt-4 font-display text-[clamp(2rem,4.4vw,3.4rem)] font-extrabold leading-[1.05] tracking-tight text-white">
              Speak freely. Understand everything.
            </h2>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-cobalt-200">
              Open the translator and try one sentence — the phrase you’d actually need at a
              canteen counter, a subway gate or a clinic reception.
            </p>
          </Reveal>
        </div>

        <div className="lg:col-span-5 lg:justify-self-end">
          <Reveal delay={0.1}>
            <div className="flex flex-col gap-4 sm:items-end">
              <Link to="/app" className="sm:w-auto">
                <Button variant="lime" size="xl" className="w-full font-bold sm:w-auto">
                  Launch YupBuddy
                  <ArrowRight size={18} />
                </Button>
              </Link>
              <p className="text-sm font-semibold text-cobalt-300 sm:text-right">
                English ⇄ 普通话 · history stored on your device
              </p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

/* ───────────────────────── Footer ───────────────────────── */
function SiteFooter() {
  return (
    <footer className="py-14">
      <div className="shell grid gap-10 md:grid-cols-12 md:gap-8">
        <div className="md:col-span-5">
          <Logo size={34} />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
            Speak freely. Understand everything. A language companion for everyday life in China.
          </p>
        </div>

        <nav aria-label="Footer" className="md:col-span-4">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-muted">Explore</p>
          <ul className="mt-4 grid gap-2.5 text-sm font-semibold">
            {NAV_LINKS.map((l) => (
              <li key={l.href}>
                <a href={l.href} className="text-ink transition-colors hover:text-cobalt-600 dark:text-white dark:hover:text-lime-400">
                  {l.label}
                </a>
              </li>
            ))}
            <li>
              <Link to="/app" className="text-ink transition-colors hover:text-cobalt-600 dark:text-white dark:hover:text-lime-400">
                Open translator
              </Link>
            </li>
          </ul>
        </nav>

        <div className="md:col-span-3">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-muted">Status</p>
          <p className="mt-4 text-sm font-semibold text-ink dark:text-white">Preview build</p>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            Translation uses an offline phrase set unless an endpoint is configured. Voice capture,
            audio playback and history are real; recognition needs a browser engine or your own
            speech endpoint.
          </p>
        </div>
      </div>

      <div className="shell mt-10 flex flex-col gap-2 border-t border-border pt-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
        <span>© {YEAR} YupBuddy</span>
        <span className="font-semibold">English ⇄ 普通话</span>
      </div>
    </footer>
  )
}

/* ───────────────────────── Page ───────────────────────── */
export function LandingPage({ darkMode, setDarkMode }) {
  return (
    <div className="min-h-screen bg-bg text-ink">
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <SiteHeader darkMode={darkMode} setDarkMode={setDarkMode} />

      <main id="main">
        <Hero />
        <ContextSection />
        <ProductSection />
        <FeaturesSection />
        <HowItWorks />
        <FaqSection />
        <FinalCta />
      </main>

      <SiteFooter />
    </div>
  )
}
