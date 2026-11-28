/* Attributes bundle bytes to source modules using the build sourcemap. */
import fs from 'node:fs'
import path from 'node:path'

const mapPath = fs.readdirSync('dist/assets').find((f) => f.endsWith('.js.map'))
const map = JSON.parse(fs.readFileSync(path.join('dist/assets', mapPath), 'utf8'))

const byPkg = new Map()
const sources = map.sources || []
const contents = map.sourcesContent || []
sources.forEach((s, i) => {
  const size = contents[i] ? Buffer.byteLength(contents[i], 'utf8') : 0
  let key
  if (s.includes('node_modules')) {
    const m =
      s.match(/node_modules\/\.pnpm\/([^/]+)\/node_modules\/((?:@[^/]+\/)?[^/]+)/) ||
      s.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/)
    key = 'npm:' + (m ? (m[2] || m[1]) : '?')
  } else {
    key = 'app:' + s.replace(/^(\.\.\/)+/, '').replace(/^.*?src\//, 'src/')
  }
  byPkg.set(key, (byPkg.get(key) || 0) + size)
})

const total = [...byPkg.values()].reduce((a, b) => a + b, 0)
console.log(`total source bytes: ${(total / 1024).toFixed(0)} KB\n`)
;[...byPkg.entries()]
  .sort((a, b) => b[1] - a[1])
  .slice(0, 25)
  .forEach(([k, v]) =>
    console.log(
      `${((v / total) * 100).toFixed(1).padStart(5)}%  ${(v / 1024).toFixed(0).padStart(6)} KB  ${k}`,
    ),
  )
