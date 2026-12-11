import { build } from 'esbuild'
import { mkdirSync, readFileSync, writeFileSync } from 'fs'

mkdirSync('./data/modules', { recursive: true })

const outfile = './data/modules/index.js'

await build({
  entryPoints: ['./src/index.ts'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'es2017',
  outfile,
  external: ['nakama-runtime'],
})

// esbuild shortens `matchInit: matchInit` to `matchInit,`. Nakama finds match
// handlers by reading `key: value` pairs in the bundle, so restore that form.
const bundle = readFileSync(outfile, 'utf8')
const fixed = bundle.replace(
  /^(\s+)(match(?:Init|JoinAttempt|Join|Leave|Loop|Terminate|Signal))(,?)$/gm,
  '$1$2: $2$3'
)
writeFileSync(outfile, fixed)

console.log('Build complete → data/modules/index.js')
