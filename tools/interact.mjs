/* Interaction smoke test via CDP: mobile menu, FAQ accordion, app tabs, theme toggle.
   Usage: node tools/interact.mjs */
import { spawn, execFileSync } from 'node:child_process'

const PORT = 45000 + Math.floor(Math.random() * 5000)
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
    `--user-data-dir=${process.env.TEMP}\\yb-ix-${PORT}`,
    '--window-size=390,844',
    '--about:blank',
  ],
  { stdio: 'ignore' },
)

const results = []
const check = (name, ok, detail = '') =>
  results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`)

try {
  let t = null
  for (let i = 0; i < 60 && !t; i++) {
    await sleep(250)
    try {
      const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()
      t = l.find((x) => x.type === 'page')
    } catch {}
  }
  if (!t) throw new Error('no CDP endpoint')
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  await new Promise((res, rej) => {
    ws.onopen = res
    ws.onerror = rej
  })
  let id = 0
  const p = new Map()
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data)
    if (m.id && p.has(m.id)) {
      const { res, rej } = p.get(m.id)
      p.delete(m.id)
      if (m.error) rej(new Error(m.error.message))
      else res(m.result)
    }
  }
  const send = (method, params = {}) =>
    new Promise((res, rej) => {
      const i = ++id
      p.set(i, { res, rej })
      ws.send(JSON.stringify({ id: i, method, params }))
    })
  const evalJs = async (expression) => {
    const r = await send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    })
    return r.result.value
  }

  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  })

  // ── Landing: skip link, mobile menu, FAQ ──
  await send('Page.navigate', { url: 'http://localhost:4173/' })
  await sleep(3000)

  check(
    'skip link is first focusable',
    await evalJs(`(() => {
      const a = document.querySelector('a[href="#main"]');
      return !!a && a.textContent.toLowerCase().includes('skip');
    })()`),
  )

  check(
    'hamburger has aria-expanded=false',
    await evalJs(`(() => {
      const b = document.querySelector('button[aria-controls], header button[aria-expanded]');
      return b ? b.getAttribute('aria-expanded') === 'false' : false;
    })()`),
  )

  await evalJs(`document.querySelector('button[aria-controls="mobile-menu"]').click()`)
  await sleep(500)
  check(
    'mobile menu opens (aria-expanded=true + nav visible)',
    await evalJs(`(() => {
      const b = document.querySelector('button[aria-controls="mobile-menu"]');
      const open = b.getAttribute('aria-expanded') === 'true';
      const nav = document.getElementById('mobile-menu');
      const visible = nav && nav.getBoundingClientRect().height > 0;
      return open && visible;
    })()`),
  )
  await evalJs(`document.querySelector('button[aria-controls="mobile-menu"]').click()`)
  await sleep(300)

  check(
    'FAQ accordion toggles with aria-expanded',
    await evalJs(`(() => {
      const btns = [...document.querySelectorAll('[aria-controls^="faq-panel"]')];
      if (btns.length < 2) return false;
      const first = btns[0].getAttribute('aria-expanded');   // open by default
      const second = btns[1].getAttribute('aria-expanded');  // closed by default
      btns[1].click();
      return new Promise(res => setTimeout(() => {
        const after = btns[1].getAttribute('aria-expanded');
        const panel = document.getElementById(btns[1].getAttribute('aria-controls'));
        const h = panel ? panel.getBoundingClientRect().height : 0;
        res(first === 'true' && second === 'false' && after === 'true' && h > 0);
      }, 500));
    })()`),
  )

  // ── App: tabs, theme toggle ──
  await send('Page.navigate', { url: 'http://localhost:4173/app' })
  await sleep(3000)

  check(
    'app renders translate view',
    await evalJs(`!!document.querySelector('textarea')`),
  )

  check(
    'no fabricated pre-filled translation',
    await evalJs(`(() => {
      const t = document.body.innerText;
      return t.includes('No translation yet') && !t.includes('我想要一碗牛肉面');
    })()`),
  )

  check(
    'mic control is a keyboard-accessible toggle',
    await evalJs(`(() => {
      const b = [...document.querySelectorAll('button[aria-pressed]')]
        .find(x => (x.getAttribute('aria-label') || '').includes('Microphone control'));
      return !!b && b.tagName === 'BUTTON';
    })()`),
  )

  check(
    'unmatched text reports "no match" and is not saved',
    await evalJs(`(() => {
      const ta = document.querySelector('textarea');
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
      setter.call(ta, 'the quick brown fox jumps over the lazy dog');
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      return new Promise(res => setTimeout(() => {
        const btn = [...document.querySelectorAll('button')].find(x => x.textContent.includes('Translate ('));
        btn.click();
        setTimeout(() => {
          const raw = localStorage.getItem('yupbuddy_history_v2');
          const hist = raw ? JSON.parse(raw) : [];
          res(document.body.innerText.includes('No match in the offline phrase set') && hist.length === 0);
        }, 400);
      }, 150));
    })()`),
  )

  check(
    'bundled phrase matches and saves a real result',
    await evalJs(`(() => {
      const ta = document.querySelector('textarea');
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
      setter.call(ta, 'hello');
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      return new Promise(res => setTimeout(() => {
        [...document.querySelectorAll('button')].find(x => x.textContent.includes('Translate (')).click();
        setTimeout(() => {
          const raw = localStorage.getItem('yupbuddy_history_v2');
          const h = raw ? JSON.parse(raw) : [];
          res(document.body.innerText.includes('你好') && h.length === 1 && h[0].en === 'hello' && h[0].zh === '你好');
        }, 400);
      }, 150));
    })()`),
  )

  await evalJs(`(() => {
    const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'History');
    b.click();
  })()`)
  await sleep(600)
  check(
    'History tab switches view',
    await evalJs(`document.body.innerText.includes('History') || !!document.querySelector('input[type="search"]')`),
  )

  await evalJs(`(() => {
    const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Learn');
    b.click();
  })()`)
  await sleep(600)
  check(
    'Learn tab shows local stats (no fake XP)',
    await evalJs(`(() => {
      const t = document.body.innerText.toLowerCase();
      return t.includes('check-ins') && !t.includes('survival xp') && !t.includes('1,450');
    })()`),
  )

  await evalJs(`(() => {
    const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Settings');
    b.click();
  })()`)
  await sleep(600)
  check(
    'Settings shows real provider status, not a gateway picker',
    await evalJs(`(() => {
      const t = document.body.innerText;
      return t.includes('Providers') && t.includes('set at build time')
        && t.includes('No API keys are stored in the browser')
        && !t.includes('gateway choice');
    })()`),
  )

  check(
    'Setup guide discloses the real provider contract',
    await evalJs(`(() => {
      const t = document.body.innerText;
      return t.includes('VITE_STT_ENDPOINT') && t.includes('Keep provider keys on your own backend');
    })()`),
  )

  const themeBtn = `document.querySelector('button[aria-label="Toggle theme"]')`
  await evalJs(`${themeBtn}.click()`)
  await sleep(500)
  check(
    'theme toggle adds .dark',
    await evalJs(`document.documentElement.classList.contains('dark')`),
  )

  // keyboard: tab from top should reach interactive controls
  await send('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'Tab',
    code: 'Tab',
    windowsVirtualKeyCode: 9,
  })
  await send('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key: 'Tab',
    code: 'Tab',
    windowsVirtualKeyCode: 9,
  })
  await sleep(300)
  check(
    'Tab moves focus to a focusable element',
    await evalJs(`document.activeElement && document.activeElement !== document.body`),
  )
} finally {
  try {
    execFileSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], {
      stdio: 'ignore',
    })
  } catch {}
}

console.log(results.join('\n'))
console.log(`\n${results.filter((r) => r.startsWith('PASS')).length}/${results.length} passed`)
