/**
 * Vercel serverless function: every /api/* request lands here (see scripts/vercel-build.ts).
 * Bundled into .vercel/output/functions/api.func/index.mjs at build time.
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { handleAccountRequest } from './account.ts'
import { handleRecipesRequest } from './openai.ts'

const cfg = {
  apiKey: process.env.OPENAI_API_KEY,
  model: process.env.OPENAI_MODEL || 'gpt-5.4-mini',
  reasoningEffort: process.env.OPENAI_REASONING_EFFORT ?? 'low',
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  // The route rewrites /api/<path> to /api?__path=<path>; restore the original path either way.
  const url = new URL(req.url ?? '/', 'http://localhost')
  const original = url.searchParams.get('__path')
  if (original !== null) req.url = `/api/${original.replace(/^\/+/, '')}`

  if (await handleRecipesRequest(req, res, cfg)) return
  if (await handleAccountRequest(req, res)) return
  res.statusCode = 404
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify({ error: 'not_found' }))
}
