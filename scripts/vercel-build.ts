/**
 * Writes the Vercel Build Output (https://vercel.com/docs/build-output-api) after `vite build`:
 *
 *   .vercel/output/static/                  the built app (dist/)
 *   .vercel/output/functions/api.func/      one Node function for /api/* (server/vercel.ts, bundled with its deps)
 *   .vercel/output/config.json              routes: /api/* -> function, files, then SPA fallback
 *
 * Runs automatically on Vercel (VERCEL=1). Locally: `node scripts/vercel-build.ts --force`.
 */
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'vite'

if (!process.env.VERCEL && !process.argv.includes('--force')) process.exit(0)

const root = resolve(import.meta.dirname, '..')
const out = resolve(root, '.vercel/output')
const func = resolve(out, 'functions/api.func')

rmSync(out, { recursive: true, force: true })
mkdirSync(func, { recursive: true })
cpSync(resolve(root, 'dist'), resolve(out, 'static'), { recursive: true })

await build({
  root,
  configFile: false,
  publicDir: false, // images are served from static/, not the function
  logLevel: 'warn',
  ssr: { noExternal: true, target: 'node' }, // bundle postgres etc.; Node built-ins stay external
  build: {
    ssr: resolve(root, 'server/vercel.ts'),
    outDir: func,
    emptyOutDir: false,
    target: 'node22',
    minify: false,
    rollupOptions: { output: { format: 'es', entryFileNames: 'index.mjs', codeSplitting: false } },
  },
})

writeFileSync(
  resolve(func, '.vc-config.json'),
  JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, maxDuration: 60 }, null, 2),
)

writeFileSync(
  resolve(out, 'config.json'),
  JSON.stringify(
    {
      version: 3,
      routes: [
        { src: '^/api/(.*)$', dest: '/api?__path=$1' },
        { handle: 'filesystem' },
        { src: '/(.*)', dest: '/index.html' },
      ],
    },
    null,
    2,
  ),
)

console.log('Vercel build output written to .vercel/output')
