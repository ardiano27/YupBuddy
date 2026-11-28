/* Accurately attributes SHIPPED minified bytes per module by walking the
   sourcemap's VLQ mappings line by line. */
import fs from 'node:fs'
import path from 'node:path'

const mapPath = fs.readdirSync('dist/assets').find((f) => f.endsWith('.js.map'))
const map = JSON.parse(fs.readFileSync(path.join('dist/assets', mapPath), 'utf8'))
const jsFile = mapPath.replace(/\.map$/, '')
const js = fs.readFileSync(path.join('dist/assets', jsFile), 'utf8')
const lines = js.split('\n')

const b64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const charToInt = Object.fromEntries([...b64].map((c, i) => [c, i]))

function decodeVlq(segment) {
  const out = []
  let value = 0
  for (const ch of segment) {
    const digit = charToInt[ch]
    if (digit === undefined) throw new Error('bad b64: ' + ch)
    const cont = digit & 32
    value += digit & 31
    if (cont) {
      value <<= 5
    } else {
      const negative = value & 1
      value >>= 1
      out.push(negative ? -value : value)
      value = 0
    }
  }
  return out
}

const srcBytes = new Map()
const totalMapped = map.mappings.split(';')
let srcIdx = 0
let srcLine = 0
let srcCol = 0
let genCol = 0

totalMapped.forEach((lineStr, lineNo) => {
  genCol = 0
  if (!lineStr) return
  const genLine = lines[lineNo] ?? ''
  const segments = []
  for (const seg of lineStr.split(',')) {
    const fields = decodeVlq(seg)
    genCol += fields[0]
    if (fields.length >= 4) {
      srcIdx += fields[1]
      srcLine += fields[2]
      srcCol += fields[3]
    }
    segments.push({ genCol, hasSource: fields.length >= 4, srcIdx })
  }
  // attribute byte spans between consecutive segment starts
  for (let i = 0; i < segments.length; i++) {
    const start = segments[i].genCol
    const end = i + 1 < segments.length ? segments[i + 1].genCol : genLine.length
    if (end <= start) continue
    const span = end - start
    const s = segments[i].hasSource ? segments[i].srcIdx : -1
    const key = s >= 0 ? map.sources[s] : '<unmapped>'
    srcBytes.set(key, (srcBytes.get(key) || 0) + span)
  }
})

function label(s) {
  if (s === '<unmapped>') return s
  if (s.includes('node_modules')) {
    const m =
      s.match(/node_modules\/\.pnpm\/([^/]+)\/node_modules\/((?:@[^/]+\/)?[^/]+)/) ||
      s.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/)
    return 'npm:' + (m ? m[2] || m[1] : '?')
  }
  return 'app:' + s.replace(/^(\.\.\/)+/, '').replace(/^.*?src\//, 'src/')
}

const byLabel = new Map()
for (const [k, v] of srcBytes) {
  const l = label(k)
  byLabel.set(l, (byLabel.get(l) || 0) + v)
}

const total = js.length
console.log(`shipped JS: ${(total / 1024).toFixed(0)} KB (uncompressed)`)
console.log(`mapped:     ${( [...byLabel.values()].reduce((a,b)=>a+b,0) / 1024).toFixed(0)} KB\n`)
;[...byLabel.entries()]
  .sort((a, b) => b[1] - a[1])
  .slice(0, 20)
  .forEach(([k, v]) =>
    console.log(
      `${((v / total) * 100).toFixed(1).padStart(5)}%  ${(v / 1024).toFixed(0).padStart(5)} KB  ${k}`,
    ),
  )
