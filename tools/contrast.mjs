/* Static WCAG contrast audit of the palette pairs used by the UI.
   Usage: node tools/contrast.mjs */
const C = {
  ink: '#17243b', muted: '#56637d', bg: '#f6f8fc', surface: '#ffffff',
  cobalt600: '#2457d6', cobalt900: '#10264a', cobalt800: '#14345f',
  cobalt100: '#e4ecfd', cobalt200: '#c9d7fa', cobalt300: '#9fb8f3',
  lime400: '#b9ef72', lime100: '#e5f4d5', white: '#ffffff', danger: '#cf3434',
  darkInk: '#f2f6fe', darkBg: '#0a1830', darkMuted: '#a9b8d8', darkCobalt100: '#1e3b6b',
}

const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
const lum = (hex) => { const r = lin(parseInt(hex.slice(1, 3), 16)), g = lin(parseInt(hex.slice(3, 5), 16)), b = lin(parseInt(hex.slice(5, 7), 16)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const blend = (fg, bg, a) => '#' + [1, 3, 5].map(i => {
  const f = parseInt(fg.slice(i, i + 2), 16), b = parseInt(bg.slice(i, i + 2), 16)
  return Math.round(f * a + b * (1 - a)).toString(16).padStart(2, '0')
}).join('')
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }

const navLight = blend(C.cobalt900, C.surface, 0.92) // .nav-glass over white
const navDark = blend('#071229', C.darkBg, 0.92)     // .dark .nav-glass over dark bg

const pairs = [
  ['body text', C.ink, C.bg],
  ['muted text', C.muted, C.bg],
  ['muted on card', C.muted, C.surface],
  ['button: white on Vibrant Blue', C.white, C.cobalt600],
  ['button: Ink on Fresh Green', C.ink, C.lime400],
  ['accent text on Soft Green', C.cobalt600, C.lime100],
  ['nav link (light)', blend(C.white, navLight, 0.85), navLight],
  ['logo wordmark on nav', C.white, navLight],
  ['nav link (dark mode)', blend(C.white, navDark, 0.85), navDark],
  ['dark body text', C.darkInk, C.darkBg],
  ['dark muted on Deep Cobalt surface', C.darkMuted, C.cobalt900],
  ['Fresh Green on Deep Cobalt', C.lime400, C.cobalt900],
  ['danger on Cloud White', C.danger, C.bg],
  ['danger on Deep Cobalt', '#ff6b6b', C.cobalt900],
]

let fails = 0
for (const [name, fg, bg] of pairs) {
  const r = ratio(fg, bg)
  const ok = r >= 4.5
  if (!ok) fails++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.toFixed(2)}:1  ${name}  (${fg} on ${bg})`)
}
console.log(`\n${pairs.length - fails}/${pairs.length} pairs meet WCAG AA (4.5:1)`)
