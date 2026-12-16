/**
 * Minimal production server: serves dist/ and the API (/api/recipes, /api/auth/*, /api/history).
 * Run after `npm run build`:  npm start   (Node 22.18+ runs this .ts file directly)
 */
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import { handleRecipesRequest } from './openai.ts'
import { handleAccountRequest } from './account.ts'

for (const file of ['.env', '.env.local']) {
  try {
    process.loadEnvFile(file)
  } catch {
    // optional
  }
}

const DIST = resolve(import.meta.dirname, '../dist')
const PORT = Number(process.env.PORT) || 3000
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
}
const cfg = { apiKey: process.env.OPENAI_API_KEY, model: process.env.OPENAI_MODEL || 'gpt-5.4-mini', reasoningEffort: process.env.OPENAI_REASONING_EFFORT ?? 'low' }

createServer(async (req, res) => {
  if (await handleRecipesRequest(req, res, cfg)) return
  if (await handleAccountRequest(req, res)) return
  const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0])
  let file = normalize(join(DIST, urlPath))
  if (!file.startsWith(DIST)) {
    res.statusCode = 403
    return res.end()
  }
  try {
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html')
  } catch {
    file = join(DIST, 'index.html')
  }
  try {
    const data = await readFile(file)
    res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream')
    res.end(data)
  } catch {
    res.statusCode = 404
    res.end('Not found')
  }
}).listen(PORT, () => {
  console.log(`Recipe Generator on http://localhost:${PORT} (AI ${cfg.apiKey ? `on, model ${cfg.model}` : 'off: OPENAI_API_KEY not set'})`)
})
