/* Real microphone pipeline test via CDP with a Chrome fake audio device.
   Usage: node tools/mic-test.mjs   (needs `vite preview` on port 4173)

   Case A: permission granted → real MediaRecorder capture, preview, track release.
   Case B: permission denied  → honest permission-denied state, no fake result.
*/
import { spawn, execFileSync } from 'node:child_process'

const PORT = 47000 + Math.floor(Math.random() * 2000)
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function launch(deny) {
  const args = [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-sandbox',
    '--use-fake-device-for-media-stream',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${process.env.TEMP}\\yb-mic-${PORT}-${deny ? 'deny' : 'ok'}`,
    '--window-size=1280,900', '--about:blank',
  ]
  if (deny) args.push('--deny-permission-prompts')
  else args.push('--use-fake-ui-for-media-stream')
  return spawn(CHROME, args, { stdio: 'ignore' })
}

async function connect() {
  let target = null
  for (let i = 0; i < 80 && !target; i++) {
    await sleep(250)
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()
      target = list.find((x) => x.type === 'page')
    } catch {}
  }
  if (!target) throw new Error('no CDP target')
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data)
    if (m.id && pending.has(m.id)) {
      const { res, rej } = pending.get(m.id)
      pending.delete(m.id)
      if (m.error) rej(new Error(m.error.message))
      else res(m.result)
    }
  }
  const send = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id
    pending.set(i, { res, rej })
    ws.send(JSON.stringify({ id: i, method, params }))
  })
  const js = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text)
    return r.result.value
  }
  return { send, js, ws }
}

const results = []
const check = (name, ok, detail = '') => results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`)

async function runCase(deny) {
  const chrome = launch(deny)
  try {
    const { send, js, ws } = await connect()
    await send('Page.enable')
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `(() => {
        const orig = navigator.mediaDevices?.getUserMedia?.bind(navigator.mediaDevices);
        if (orig) navigator.mediaDevices.getUserMedia = async (...args) => {
          const stream = await orig(...args);
          window.__ybTracks = stream.getTracks();
          return stream;
        };
      })()`,
    })
    await send('Page.navigate', { url: 'http://localhost:4173/app' })
    await sleep(2500)

    const label = deny ? 'denied' : 'granted'
    check(`${label}: translate view ready`, await js(`!!document.querySelector('button.ptt-btn')`))

    await js(`document.querySelector('button.ptt-btn').click()`)
    await sleep(deny ? 1200 : 900)

    if (deny) {
      const t = await js(`document.body.innerText`)
      check('denied: permission-denied state shown', /permission denied/i.test(t))
      check('denied: honest error message', t.includes('Microphone permission was denied'))
      check('denied: no audio preview', !t.includes('Your recording'))
      check('denied: no fabricated transcript saved', await js(`(() => {
        const raw = localStorage.getItem('yupbuddy_history_v2');
        return !raw || JSON.parse(raw).length === 0;
      })()`))
    } else {
      const during = await js(`document.body.innerText`)
      check('granted: recording state shown', /recording audio/i.test(during), during.match(/idle|requesting|recording|processing|recognizing|translating|completed|failed|permission denied/ig)?.slice(0, 3).join(' > ') || '')

      await js(`document.querySelector('button.ptt-btn').click()`)
      await sleep(2500)

      const after = await js(`document.body.innerText`)
      check('granted: capture state reached', /completed|failed|recognizing/i.test(after), after.match(/idle|requesting|recording|processing|recognizing|translating|completed|failed|permission denied/ig)?.slice(0, 4).join(' > ') || '')
      check('granted: real audio preview exists', await js(`!!document.querySelector('audio[aria-label^="Preview of the audio"]')`))
      check('granted: preview uses blob URL', await js(`(document.querySelector('audio[aria-label^="Preview of the audio"]')?.getAttribute('src') || '').startsWith('blob:')`))
      check('granted: microphone tracks released', await js(`Array.isArray(window.__ybTracks) && window.__ybTracks.length > 0 && window.__ybTracks.every(t => t.readyState === 'ended')`))
      check('granted: no fake transcript saved', await js(`(() => {
        const raw = localStorage.getItem('yupbuddy_history_v2');
        const h = raw ? JSON.parse(raw) : [];
        return h.every(x => typeof x.en === 'string' && x.en.trim().length > 0);
      })()`))
    }
    ws.close()
  } finally {
    try { execFileSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' }) } catch {}
  }
}

try {
  await runCase(false)
  await runCase(true)
} catch (err) {
  results.push(`FAIL  harness error — ${err.message}`)
}
console.log(results.join('\n'))
console.log(`\n${results.filter(r => r.startsWith('PASS')).length}/${results.length} passed`)
