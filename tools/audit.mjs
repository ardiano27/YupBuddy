/* Layout audit: reports horizontal overflow and off-viewport elements at a given width.
   Usage: node tools/audit.mjs <url> <width> */
import { spawn, execFileSync } from 'node:child_process'

const url = process.argv[2]
const width = parseInt(process.argv[3], 10) || 390
const PORT = 30000 + Math.floor(Math.random() * 20000)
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
    `--user-data-dir=${process.env.TEMP}\\yb-audit-${PORT}`,
    `--window-size=${Math.max(width, 800)},900`,
    '--about:blank',
  ],
  { stdio: 'ignore' },
)

try {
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
    height: 900,
    deviceScaleFactor: 1,
    mobile: width < 500,
  })
  await send('Page.navigate', { url })
  await sleep(3500)

  const { result } = await send('Runtime.evaluate', {
    returnByValue: true,
    expression: `(() => {
      const vw = document.documentElement.clientWidth;
      const scrollW = document.documentElement.scrollWidth;
      const offenders = [];
      document.querySelectorAll('*').forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && (r.right > vw + 1 || r.left < -1)) {
          const cls = (el.className && el.className.baseVal !== undefined
            ? el.className.baseVal : el.className || '').toString();
          offenders.push({
            tag: el.tagName, cls: cls.slice(0, 80),
            left: Math.round(r.left), right: Math.round(r.right),
            text: (el.textContent || '').trim().slice(0, 40)
          });
        }
      });
      // keep only top-level offenders (drop elements fully inside another offender)
      const inside = (a, b) => a.left >= b.left - 1 && a.right <= b.right + 1 && a !== b;
      const filtered = offenders.filter(o =>
        !offenders.some(b => inside(o, b) && b.right - b.left > o.right - o.left)
      );
      return { vw, scrollW, count: filtered.length, offenders: filtered.slice(0, 20) };
    })()`,
  })
  const v = result.value
  console.log(`${url} @${width}px → viewport=${v.vw} scrollWidth=${v.scrollW} overflowing=${v.count}`)
  v.offenders.forEach((o) =>
    console.log(`  [${o.left}..${o.right}] <${o.tag}> ${o.cls} :: ${o.text}`),
  )
} finally {
  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' })
    } else {
      chrome.kill('SIGKILL')
    }
  } catch {}
}
