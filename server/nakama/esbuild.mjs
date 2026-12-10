import { build } from 'esbuild'
import { mkdirSync } from 'fs'

mkdirSync('./data/modules', { recursive: true })

await build({
  entryPoints: ['./src/index.ts'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'es2017',
  outfile: './data/modules/index.js',
  external: ['nakama-runtime'],
})

console.log('Build complete → data/modules/index.js')
