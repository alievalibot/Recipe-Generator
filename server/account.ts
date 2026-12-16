/**
 * Accounts and request history.
 *
 *   POST   /api/auth/signup    { email, password }  -> { user }
 *   POST   /api/auth/signin    { email, password }  -> { user }
 *   POST   /api/auth/signout
 *   GET    /api/auth/me                             -> { user } (null when signed out)
 *   GET    /api/history                             -> { items: HistorySummary[] }
 *   POST   /api/history        { result }           -> { item }
 *   GET    /api/history/:id                         -> { item, result }
 *   DELETE /api/history/:id
 *
 * Sessions: a random token in an HttpOnly, SameSite=Lax cookie; only its SHA-256 is stored.
 * Passwords: scrypt with a per-user salt.
 */
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { promisify } from 'node:util'
import { getDb } from './db.ts'

const scrypt = promisify(scryptCb) as (password: string, salt: Buffer, keylen: number) => Promise<Buffer>

const COOKIE = 'rg_session'
const SESSION_DAYS = 30
const HISTORY_LIMIT = 100
const MAX_RESULT_BYTES = 600_000
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

class HttpError extends Error {
  status: number
  code: string
  constructor(status: number, code: string, message?: string) {
    super(message ?? code)
    this.status = status
    this.code = code
  }
}

interface User {
  id: number
  email: string
}

// ---------- helpers ----------

function send(res: ServerResponse, status: number, payload?: unknown) {
  res.statusCode = status
  res.setHeader('Cache-Control', 'no-store')
  if (payload === undefined) return res.end()
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(payload))
}

async function readJson(req: IncomingMessage, limit: number): Promise<Record<string, unknown>> {
  // JSON only: a cross-site HTML form cannot send it, which (with SameSite cookies) blocks CSRF.
  if (!String(req.headers['content-type'] ?? '').startsWith('application/json')) throw new HttpError(415, 'unsupported_media_type')
  let size = 0
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    size += (chunk as Buffer).length
    if (size > limit) throw new HttpError(413, 'too_large')
    chunks.push(chunk as Buffer)
  }
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (data && typeof data === 'object' && !Array.isArray(data)) return data
  } catch {
    // fall through
  }
  throw new HttpError(400, 'bad_request')
}

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')

function readCookie(req: IncomingMessage, name: string): string | undefined {
  for (const part of String(req.headers.cookie ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === name) return decodeURIComponent(v.join('='))
  }
}

function isHttps(req: IncomingMessage) {
  return (req.socket as { encrypted?: boolean }).encrypted === true || req.headers['x-forwarded-proto'] === 'https'
}

function setSessionCookie(req: IncomingMessage, res: ServerResponse, token: string, maxAge: number) {
  const parts = [`${COOKIE}=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAge}`]
  if (isHttps(req)) parts.push('Secure')
  res.setHeader('Set-Cookie', parts.join('; '))
}

// ---------- passwords ----------

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await scrypt(password, salt, 64)
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, saltHex, keyHex] = stored.split('$')
  if (algo !== 'scrypt' || !saltHex || !keyHex) return false
  const expected = Buffer.from(keyHex, 'hex')
  const actual = await scrypt(password, Buffer.from(saltHex, 'hex'), expected.length)
  return timingSafeEqual(actual, expected)
}

// A real hash to compare against when the email is unknown, so timing doesn't reveal which emails exist.
let dummyHash: Promise<string> | null = null

// ---------- sign-in rate limit (per IP, in memory) ----------

const attempts = new Map<string, { count: number; until: number }>()
const WINDOW_MS = 15 * 60_000
const MAX_ATTEMPTS = 10

function clientIp(req: IncomingMessage) {
  return req.socket.remoteAddress ?? 'unknown'
}

function checkRateLimit(req: IncomingMessage) {
  const entry = attempts.get(clientIp(req))
  if (entry && entry.until > Date.now() && entry.count >= MAX_ATTEMPTS) throw new HttpError(429, 'too_many_attempts')
}

function recordFailure(req: IncomingMessage) {
  const ip = clientIp(req)
  const now = Date.now()
  const entry = attempts.get(ip)
  if (!entry || entry.until < now) attempts.set(ip, { count: 1, until: now + WINDOW_MS })
  else entry.count++
}

// ---------- sessions ----------

function createSession(req: IncomingMessage, res: ServerResponse, userId: number) {
  const token = randomBytes(32).toString('base64url')
  const expires = Date.now() + SESSION_DAYS * 86_400_000
  const db = getDb()
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now())
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(sha256(token), userId, expires)
  setSessionCookie(req, res, token, SESSION_DAYS * 86_400)
}

function currentUser(req: IncomingMessage): User | null {
  const token = readCookie(req, COOKIE)
  if (!token) return null
  const row = getDb()
    .prepare('SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?')
    .get(sha256(token), Date.now()) as { id: number; email: string } | undefined
  return row ? { id: row.id, email: row.email } : null
}

function requireUser(req: IncomingMessage): User {
  const user = currentUser(req)
  if (!user) throw new HttpError(401, 'unauthorized')
  return user
}

function credentials(body: Record<string, unknown>) {
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''
  return { email, password }
}

const publicUser = (u: User) => ({ email: u.email })

// ---------- auth routes ----------

async function signUp(req: IncomingMessage, res: ServerResponse) {
  const { email, password } = credentials(await readJson(req, 4_000))
  if (!EMAIL_RE.test(email) || email.length > 254) throw new HttpError(400, 'invalid_email')
  if (password.length < 8 || password.length > 128) throw new HttpError(400, 'weak_password')
  const db = getDb()
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) throw new HttpError(409, 'email_taken')
  const hash = await hashPassword(password)
  const { lastInsertRowid } = db.prepare('INSERT INTO users (email, password_hash, created_at) VALUES (?, ?, ?)').run(email, hash, Date.now())
  const user = { id: Number(lastInsertRowid), email }
  createSession(req, res, user.id)
  send(res, 201, { user: publicUser(user) })
}

async function signIn(req: IncomingMessage, res: ServerResponse) {
  checkRateLimit(req)
  const { email, password } = credentials(await readJson(req, 4_000))
  const row = getDb().prepare('SELECT id, email, password_hash FROM users WHERE email = ?').get(email) as
    | { id: number; email: string; password_hash: string }
    | undefined
  dummyHash ??= hashPassword(randomBytes(16).toString('hex'))
  const ok = await verifyPassword(password, row ? row.password_hash : await dummyHash)
  if (!row || !ok) {
    recordFailure(req)
    throw new HttpError(401, 'invalid_credentials')
  }
  attempts.delete(clientIp(req))
  createSession(req, res, row.id)
  send(res, 200, { user: publicUser(row) })
}

function signOut(req: IncomingMessage, res: ServerResponse) {
  const token = readCookie(req, COOKIE)
  if (token) getDb().prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token))
  setSessionCookie(req, res, '', 0)
  send(res, 204)
}

// ---------- history routes ----------

interface HistoryRow {
  id: number
  created_at: number
  input_json: string
  recipe_count: number
  top_recipes: string
  ai_count: number
}

function summary(row: HistoryRow) {
  return {
    id: row.id,
    createdAt: row.created_at,
    input: JSON.parse(row.input_json),
    recipeCount: row.recipe_count,
    topRecipes: JSON.parse(row.top_recipes) as string[],
    aiCount: row.ai_count,
  }
}

const strings = (v: unknown, max: number) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, max).map((s) => s.slice(0, 60)) : [])

async function saveHistory(req: IncomingMessage, res: ServerResponse, user: User) {
  const body = await readJson(req, MAX_RESULT_BYTES)
  const result = body.result as Record<string, unknown> | undefined
  const input = result?.input as { ingredients?: unknown; preferences?: Record<string, unknown> } | undefined
  if (!result || !Array.isArray(result.recipes) || !input || !input.preferences) throw new HttpError(400, 'bad_request')

  const prefs = input.preferences
  const cleanInput = {
    ingredients: strings(input.ingredients, 30),
    preferences: {
      diet: ['all', 'vegetarian', 'vegan'].includes(prefs.diet as string) ? prefs.diet : 'all',
      allergens: strings(prefs.allergens, 12),
      cuisines: strings(prefs.cuisines, 5),
    },
  }
  const recipes = result.recipes as { recipe?: { name?: unknown; source?: unknown } }[]
  const top = recipes.slice(0, 3).map((r) => String(r?.recipe?.name ?? '').slice(0, 80))
  const aiCount = recipes.filter((r) => r?.recipe?.source === 'ai').length
  const now = Date.now()

  const db = getDb()
  const { lastInsertRowid } = db
    .prepare('INSERT INTO requests (user_id, created_at, input_json, recipe_count, top_recipes, ai_count, result_json) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(user.id, now, JSON.stringify(cleanInput), recipes.length, JSON.stringify(top), aiCount, JSON.stringify({ ...result, input: cleanInput }))
  // Keep the newest HISTORY_LIMIT entries per user.
  db.prepare('DELETE FROM requests WHERE user_id = ? AND id NOT IN (SELECT id FROM requests WHERE user_id = ? ORDER BY created_at DESC LIMIT ?)').run(
    user.id,
    user.id,
    HISTORY_LIMIT,
  )
  send(res, 201, {
    item: summary({ id: Number(lastInsertRowid), created_at: now, input_json: JSON.stringify(cleanInput), recipe_count: recipes.length, top_recipes: JSON.stringify(top), ai_count: aiCount }),
  })
}

function listHistory(res: ServerResponse, user: User) {
  const rows = getDb()
    .prepare('SELECT id, created_at, input_json, recipe_count, top_recipes, ai_count FROM requests WHERE user_id = ? ORDER BY created_at DESC LIMIT ?')
    .all(user.id, HISTORY_LIMIT) as unknown as HistoryRow[]
  send(res, 200, { items: rows.map(summary) })
}

function getHistory(res: ServerResponse, user: User, id: number) {
  const row = getDb()
    .prepare('SELECT id, created_at, input_json, recipe_count, top_recipes, ai_count, result_json FROM requests WHERE id = ? AND user_id = ?')
    .get(id, user.id) as (HistoryRow & { result_json: string }) | undefined
  if (!row) throw new HttpError(404, 'not_found')
  send(res, 200, { item: summary(row), result: JSON.parse(row.result_json) })
}

function deleteHistory(res: ServerResponse, user: User, id: number) {
  const { changes } = getDb().prepare('DELETE FROM requests WHERE id = ? AND user_id = ?').run(id, user.id)
  if (!changes) throw new HttpError(404, 'not_found')
  send(res, 204)
}

// ---------- router ----------

/** Node-style handler for /api/auth/* and /api/history*. Returns true if it handled the request. */
export async function handleAccountRequest(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const path = (req.url ?? '').split('?')[0].replace(/\/+$/, '')
  const m = path.match(/\/api\/(auth\/(?:signup|signin|signout|me)|history)(?:\/(\d+))?$/)
  if (!m) return false
  const [, route, idStr] = m
  const method = req.method ?? 'GET'
  try {
    if (route === 'auth/signup' && method === 'POST') await signUp(req, res)
    else if (route === 'auth/signin' && method === 'POST') await signIn(req, res)
    else if (route === 'auth/signout' && method === 'POST') signOut(req, res)
    else if (route === 'auth/me' && method === 'GET') {
      const user = currentUser(req)
      send(res, 200, { user: user ? publicUser(user) : null })
    } else if (route === 'history' && !idStr && method === 'GET') listHistory(res, requireUser(req))
    else if (route === 'history' && !idStr && method === 'POST') await saveHistory(req, res, requireUser(req))
    else if (route === 'history' && idStr && method === 'GET') getHistory(res, requireUser(req), Number(idStr))
    else if (route === 'history' && idStr && method === 'DELETE') deleteHistory(res, requireUser(req), Number(idStr))
    else throw new HttpError(405, 'method_not_allowed')
  } catch (e) {
    const err = e instanceof HttpError ? e : new HttpError(500, 'server_error')
    if (err.status >= 500) console.error('[api/account]', e)
    send(res, err.status, { error: err.code })
  }
  return true
}
