/* Dependency-free mobile/desktop screenshot tool using Chrome DevTools Protocol.
   Usage: node tools/shot.mjs <url> <out.png> <width> <height> [fullPage]
   Fixes the Windows headless min-window-width (~504px) problem by using
   Emulation.setDeviceMetricsOverride instead of --window-size. */
import { spawn, execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const [url, out, wArg, hArg, modeArg, flagArg] = process.argv.slice(2)
const width = parseInt(wArg, 10) || 390
const height = parseInt(hArg, 10) || 844
const fullPage = modeArg === 'full'
// 5th arg: 'full' for full-page, otherwise a scroll offset in px
const scrollY = modeArg && modeArg !== 'full' ? parseInt(modeArg, 10) || 0 : 0
const darkMode = flagArg === 'dark'
const PORT = 10000 + Math.floor(Math.random() * 20000)

const CHROME =
  process.env.CHROME_PATH ||
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-sandbox',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${process.env.TEMP}\\yb-cdp-${PORT}`,
    `--window-size=${Math.max(width, 800)},${height}`,
    '--about:blank',
  ],
  { stdio: 'ignore', detached: false },
)

try {
  // Wait for the DevTools endpoint
  let target = null
  for (let i = 0; i < 60 && !target; i++) {
    await sleep(250)
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()
      target = list.find((t) => t.type === 'page')
    } catch {}
  }
  if (!target) throw new Error('CDP endpoint never came up')

  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((res, rej) => {
    ws.onopen = res
    ws.onerror = rej
  })

  let id = 0
  const pending = new Map()
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data)
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id)
      pending.delete(msg.id)
      if (msg.error) rej(new Error(msg.error.message))
      else res(msg.result)
    }
  }
  const send = (method, params = {}) =>
    new Promise((res, rej) => {
      const mid = ++id
      pending.set(mid, { res, rej })
      ws.send(JSON.stringify({ id: mid, method, params }))
    })

  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: width < 500 ? 2 : 1,
    mobile: width < 500,
  })
  await send('Page.navigate', { url })
  await sleep(3500) // let fonts + framer-motion settle

  if (darkMode) {
    await send('Runtime.evaluate', {
      expression: `document.documentElement.classList.add('dark'); localStorage.setItem('yupbuddy_dark_mode', 'true')`,
    })
    await sleep(800)
  }

  const { result: loc } = await send('Runtime.evaluate', {
    expression: 'location.href + " | " + document.title',
    returnByValue: true,
  })
  console.log('landed:', loc.value)

  if (scrollY > 0) {
    await send('Runtime.evaluate', {
      expression: `window.scrollTo({ top: ${scrollY}, behavior: 'instant' })`,
    })
    await sleep(1200) // let reveal animations finish
  }

  let clip
  if (fullPage) {
    const { contentSize } = await send('Page.getLayoutMetrics')
    clip = {
      x: 0,
      y: 0,
      width: Math.ceil(contentSize.width),
      height: Math.min(Math.ceil(contentSize.height), 30000),
      scale: 1,
    }
  }

  const { data } = await send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: fullPage,
    ...(clip ? { clip } : {}),
  })
  writeFileSync(out, Buffer.from(data, 'base64'))
  console.log(`saved ${out} (${width}x${clip ? clip.height : height})`)
} finally {
  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' })
    } else {
      chrome.kill('SIGKILL')
    }
  } catch {}
}
