/**
 * Accounts, two-factor authentication and request history.
 *
 *   POST   /api/auth/signup       { email, password }  -> { user }
 *   POST   /api/auth/signin       { email, password }  -> { user } | { mfaRequired: true }
 *   POST   /api/auth/2fa/verify   { code }             -> { user }   (second step of sign-in)
 *   POST   /api/auth/signout
 *   GET    /api/auth/me                                -> { user } (null when signed out)
 *
 *   POST   /api/auth/2fa/setup                         -> { secret, otpauthUri }
 *   POST   /api/auth/2fa/enable   { code }             -> { recoveryCodes }
 *   POST   /api/auth/2fa/disable  { code }
 *
 *   GET    /api/history                                -> { items: HistorySummary[] }
 *   POST   /api/history           { result }           -> { item }
 *   GET    /api/history/:id                            -> { item, result }
 *   DELETE /api/history/:id
 *
 * Sessions: a random token in an HttpOnly, SameSite=Lax cookie; only its SHA-256 is stored.
 * Passwords: scrypt with a per-user salt. 2FA: TOTP (Google Authenticator) plus one-time recovery codes.
 */
import { createHash, randomBytes, randomInt, scrypt as scryptCb, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { promisify } from 'node:util'
import { DbNotConfigured, getDb } from './db.ts'
import { generateSecret, otpauthUri, verifyTotp } from './totp.ts'

const scrypt = promisify(scryptCb) as (password: string, salt: Buffer, keylen: number) => Promise<Buffer>

const ISSUER = 'Recipe Generator'
const SESSION_COOKIE = 'rg_session'
const MFA_COOKIE = 'rg_mfa'
const SESSION_DAYS = 30
const MFA_TICKET_MINUTES = 5
const MFA_TICKET_ATTEMPTS = 5
const RECOVERY_CODE_COUNT = 8
const HISTORY_LIMIT = 100
const MAX_RESULT_BYTES = 600_000
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const RATE_WINDOW_MS = 15 * 60_000
const MAX_SIGNIN_FAILURES = 10 // per IP
const MAX_CODE_FAILURES = 10 // per user, across tickets

class HttpError extends Error {
  status: number
  code: string
  constructor(status: number, code: string) {
    super(code)
    this.status = status
    this.code = code
  }
}

interface User {
  id: number
  email: string
  twoFactor: boolean
}

interface UserRow {
  id: number | string
  email: string
  password_hash: string
  totp_secret: string | null
  totp_pending: string | null
  totp_last_step: number | string | null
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
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
    if (data && typeof data === 'object' && !Array.isArray(data)) return data
  } catch {
    // fall through
  }
  throw new HttpError(400, 'bad_request')
}

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')
const now = () => Date.now()

function readCookie(req: IncomingMessage, name: string): string | undefined {
  for (const part of String(req.headers.cookie ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === name) return decodeURIComponent(v.join('='))
  }
}

function isHttps(req: IncomingMessage) {
  return (req.socket as { encrypted?: boolean }).encrypted === true || req.headers['x-forwarded-proto'] === 'https'
}

function setCookie(req: IncomingMessage, res: ServerResponse, name: string, value: string, maxAge: number) {
  const parts = [`${name}=${value}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAge}`]
  if (isHttps(req)) parts.push('Secure')
  const prev = res.getHeader('Set-Cookie')
  const list = Array.isArray(prev) ? prev : prev ? [String(prev)] : []
  res.setHeader('Set-Cookie', [...list, parts.join('; ')])
}

function clientIp(req: IncomingMessage) {
  // On Vercel the platform sets x-forwarded-for; elsewhere it could be spoofed, so use the socket.
  if (process.env.VERCEL) {
    const fwd = String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim()
    if (fwd) return fwd
  }
  return req.socket.remoteAddress ?? 'unknown'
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

// ---------- rate limiting (stored in the database, so it holds across serverless instances) ----------

async function checkRateLimit(key: string, max: number) {
  const db = await getDb()
  const [row] = await db.query<{ n: number | string }>('SELECT COUNT(*) AS n FROM auth_failures WHERE key = $1 AND at > $2', [key, now() - RATE_WINDOW_MS])
  if (Number(row?.n ?? 0) >= max) throw new HttpError(429, 'too_many_attempts')
}

async function recordFailure(key: string) {
  const db = await getDb()
  await db.query('DELETE FROM auth_failures WHERE at < $1', [now() - RATE_WINDOW_MS])
  await db.query('INSERT INTO auth_failures (key, at) VALUES ($1, $2)', [key, now()])
}

async function clearFailures(key: string) {
  await (await getDb()).query('DELETE FROM auth_failures WHERE key = $1', [key])
}

// ---------- sessions ----------

async function createSession(req: IncomingMessage, res: ServerResponse, userId: number) {
  const token = randomBytes(32).toString('base64url')
  const db = await getDb()
  await db.query('DELETE FROM sessions WHERE expires_at < $1', [now()])
  await db.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [sha256(token), userId, now() + SESSION_DAYS * 86_400_000])
  setCookie(req, res, SESSION_COOKIE, token, SESSION_DAYS * 86_400)
}

async function currentUser(req: IncomingMessage): Promise<User | null> {
  const token = readCookie(req, SESSION_COOKIE)
  if (!token) return null
  const db = await getDb()
  const [row] = await db.query<UserRow>(
    'SELECT u.id, u.email, u.totp_secret FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > $2',
    [sha256(token), now()],
  )
  return row ? toUser(row) : null
}

async function requireUser(req: IncomingMessage): Promise<User> {
  const user = await currentUser(req)
  if (!user) throw new HttpError(401, 'unauthorized')
  return user
}

const toUser = (row: Pick<UserRow, 'id' | 'email' | 'totp_secret'>): User => ({ id: Number(row.id), email: row.email, twoFactor: !!row.totp_secret })
const publicUser = (u: User) => ({ email: u.email, twoFactor: u.twoFactor })

async function loadUser(id: number): Promise<UserRow> {
  const [row] = await (await getDb()).query<UserRow>('SELECT * FROM users WHERE id = $1', [id])
  if (!row) throw new HttpError(401, 'unauthorized')
  return row
}

function credentials(body: Record<string, unknown>) {
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''
  return { email, password }
}

const codeFrom = (body: Record<string, unknown>) => (typeof body.code === 'string' ? body.code.trim().slice(0, 40) : '')

// ---------- two-factor codes ----------

/** "ABCD-EFGH" style, 40 bits of entropy each. Shown once; only hashes are stored. */
function newRecoveryCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // no 0/O, 1/I
  let s = ''
  for (let i = 0; i < 8; i++) s += chars[randomInt(chars.length)]
  return `${s.slice(0, 4)}-${s.slice(4)}`
}

const normalizeRecovery = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '')

/**
 * Accepts a current authenticator code (not reused) or an unused recovery code.
 * Marks whichever matched as used. Returns false for anything else.
 */
async function consumeSecondFactor(user: UserRow, code: string): Promise<boolean> {
  const db = await getDb()
  const digits = code.replace(/\s/g, '')
  if (user.totp_secret && /^\d{6}$/.test(digits)) {
    const step = verifyTotp(user.totp_secret, digits)
    if (step === null || (user.totp_last_step !== null && step <= Number(user.totp_last_step))) return false
    await db.query('UPDATE users SET totp_last_step = $1 WHERE id = $2', [step, user.id])
    return true
  }
  const normalized = normalizeRecovery(code)
  if (normalized.length !== 8) return false
  const used = await db.query<{ id: number }>(
    'UPDATE recovery_codes SET used_at = $1 WHERE user_id = $2 AND code_hash = $3 AND used_at IS NULL RETURNING id',
    [now(), user.id, sha256(normalized)],
  )
  return used.length > 0
}

// ---------- auth routes ----------

async function signUp(req: IncomingMessage, res: ServerResponse) {
  const { email, password } = credentials(await readJson(req, 4_000))
  if (!EMAIL_RE.test(email) || email.length > 254) throw new HttpError(400, 'invalid_email')
  if (password.length < 8 || password.length > 128) throw new HttpError(400, 'weak_password')
  const db = await getDb()
  if ((await db.query('SELECT 1 FROM users WHERE email = $1', [email])).length) throw new HttpError(409, 'email_taken')
  const hash = await hashPassword(password)
  const [row] = await db.query<{ id: number | string }>(
    'INSERT INTO users (email, password_hash, created_at) VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING RETURNING id',
    [email, hash, now()],
  )
  if (!row) throw new HttpError(409, 'email_taken')
  const user: User = { id: Number(row.id), email, twoFactor: false }
  await createSession(req, res, user.id)
  send(res, 201, { user: publicUser(user) })
}

async function signIn(req: IncomingMessage, res: ServerResponse) {
  const ipKey = `signin:${clientIp(req)}`
  await checkRateLimit(ipKey, MAX_SIGNIN_FAILURES)
  const { email, password } = credentials(await readJson(req, 4_000))
  const db = await getDb()
  const [row] = await db.query<UserRow>('SELECT * FROM users WHERE email = $1', [email])
  dummyHash ??= hashPassword(randomBytes(16).toString('hex'))
  const ok = await verifyPassword(password, row ? row.password_hash : await dummyHash)
  if (!row || !ok) {
    await recordFailure(ipKey)
    throw new HttpError(401, 'invalid_credentials')
  }
  await clearFailures(ipKey)

  if (row.totp_secret) {
    // Password is right, but no session until the second factor is checked.
    const ticket = randomBytes(32).toString('base64url')
    await db.query('DELETE FROM mfa_tickets WHERE expires_at < $1 OR user_id = $2', [now(), row.id])
    await db.query('INSERT INTO mfa_tickets (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [
      sha256(ticket),
      row.id,
      now() + MFA_TICKET_MINUTES * 60_000,
    ])
    setCookie(req, res, MFA_COOKIE, ticket, MFA_TICKET_MINUTES * 60)
    return send(res, 200, { mfaRequired: true })
  }

  await createSession(req, res, Number(row.id))
  send(res, 200, { user: publicUser(toUser(row)) })
}

async function verifySecondStep(req: IncomingMessage, res: ServerResponse) {
  const ticket = readCookie(req, MFA_COOKIE)
  if (!ticket) throw new HttpError(401, 'mfa_expired')
  const db = await getDb()
  const [t] = await db.query<{ user_id: number | string; attempts: number }>(
    'SELECT user_id, attempts FROM mfa_tickets WHERE token_hash = $1 AND expires_at > $2',
    [sha256(ticket), now()],
  )
  if (!t) throw new HttpError(401, 'mfa_expired')
  const userKey = `mfa:${t.user_id}`
  await checkRateLimit(userKey, MAX_CODE_FAILURES)

  const user = await loadUser(Number(t.user_id))
  const code = codeFrom(await readJson(req, 1_000))
  if (!(await consumeSecondFactor(user, code))) {
    await recordFailure(userKey)
    const [updated] = await db.query<{ attempts: number }>('UPDATE mfa_tickets SET attempts = attempts + 1 WHERE token_hash = $1 RETURNING attempts', [
      sha256(ticket),
    ])
    if (!updated || updated.attempts >= MFA_TICKET_ATTEMPTS) {
      await db.query('DELETE FROM mfa_tickets WHERE token_hash = $1', [sha256(ticket)])
      setCookie(req, res, MFA_COOKIE, '', 0)
      throw new HttpError(401, 'mfa_expired')
    }
    throw new HttpError(401, 'invalid_code')
  }

  await db.query('DELETE FROM mfa_tickets WHERE token_hash = $1', [sha256(ticket)])
  await clearFailures(userKey)
  setCookie(req, res, MFA_COOKIE, '', 0)
  await createSession(req, res, Number(user.id))
  send(res, 200, { user: publicUser(toUser(user)) })
}

async function signOut(req: IncomingMessage, res: ServerResponse) {
  const token = readCookie(req, SESSION_COOKIE)
  if (token) await (await getDb()).query('DELETE FROM sessions WHERE token_hash = $1', [sha256(token)])
  setCookie(req, res, SESSION_COOKIE, '', 0)
  send(res, 204)
}

// ---------- 2FA management (signed in) ----------

async function setupTwoFactor(res: ServerResponse, user: User) {
  if (user.twoFactor) throw new HttpError(409, 'already_enabled')
  const secret = generateSecret()
  await (await getDb()).query('UPDATE users SET totp_pending = $1 WHERE id = $2', [secret, user.id])
  send(res, 200, { secret, otpauthUri: otpauthUri(secret, user.email, ISSUER) })
}

async function enableTwoFactor(req: IncomingMessage, res: ServerResponse, user: User) {
  const key = `mfa:${user.id}`
  await checkRateLimit(key, MAX_CODE_FAILURES)
  const code = codeFrom(await readJson(req, 1_000)).replace(/\s/g, '')
  const row = await loadUser(user.id)
  if (row.totp_secret) throw new HttpError(409, 'already_enabled')
  if (!row.totp_pending) throw new HttpError(400, 'setup_required')
  const step = verifyTotp(row.totp_pending, code)
  if (step === null) {
    await recordFailure(key)
    throw new HttpError(400, 'invalid_code')
  }
  await clearFailures(key)

  const codes = Array.from({ length: RECOVERY_CODE_COUNT }, newRecoveryCode)
  const db = await getDb()
  await db.query('UPDATE users SET totp_secret = totp_pending, totp_pending = NULL, totp_last_step = $1 WHERE id = $2', [step, user.id])
  await db.query('DELETE FROM recovery_codes WHERE user_id = $1', [user.id])
  for (const c of codes) await db.query('INSERT INTO recovery_codes (user_id, code_hash) VALUES ($1, $2)', [user.id, sha256(normalizeRecovery(c))])
  // Sign out other devices: from now on they need the second factor too.
  await db.query('DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2', [user.id, sha256(readCookie(req, SESSION_COOKIE) ?? '')])
  send(res, 200, { recoveryCodes: codes })
}

async function disableTwoFactor(req: IncomingMessage, res: ServerResponse, user: User) {
  const key = `mfa:${user.id}`
  await checkRateLimit(key, MAX_CODE_FAILURES)
  const code = codeFrom(await readJson(req, 1_000))
  const row = await loadUser(user.id)
  if (!row.totp_secret) throw new HttpError(409, 'not_enabled')
  if (!(await consumeSecondFactor(row, code))) {
    await recordFailure(key)
    throw new HttpError(400, 'invalid_code')
  }
  await clearFailures(key)
  const db = await getDb()
  await db.query('UPDATE users SET totp_secret = NULL, totp_pending = NULL, totp_last_step = NULL WHERE id = $1', [user.id])
  await db.query('DELETE FROM recovery_codes WHERE user_id = $1', [user.id])
  send(res, 204)
}

// ---------- history routes ----------

interface HistoryRow {
  id: number | string
  created_at: number | string
  input_json: string
  recipe_count: number | string
  top_recipes: string
  ai_count: number | string
}

function summary(row: HistoryRow) {
  return {
    id: Number(row.id),
    createdAt: Number(row.created_at),
    input: JSON.parse(row.input_json),
    recipeCount: Number(row.recipe_count),
    topRecipes: JSON.parse(row.top_recipes) as string[],
    aiCount: Number(row.ai_count),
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
  const createdAt = now()

  const db = await getDb()
  const [row] = await db.query<{ id: number | string }>(
    'INSERT INTO requests (user_id, created_at, input_json, recipe_count, top_recipes, ai_count, result_json) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id',
    [user.id, createdAt, JSON.stringify(cleanInput), recipes.length, JSON.stringify(top), aiCount, JSON.stringify({ ...result, input: cleanInput })],
  )
  // Keep the newest HISTORY_LIMIT entries per user.
  await db.query('DELETE FROM requests WHERE user_id = $1 AND id NOT IN (SELECT id FROM requests WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2)', [
    user.id,
    HISTORY_LIMIT,
  ])
  send(res, 201, {
    item: summary({ id: row.id, created_at: createdAt, input_json: JSON.stringify(cleanInput), recipe_count: recipes.length, top_recipes: JSON.stringify(top), ai_count: aiCount }),
  })
}

async function listHistory(res: ServerResponse, user: User) {
  const rows = await (await getDb()).query<HistoryRow>(
    'SELECT id, created_at, input_json, recipe_count, top_recipes, ai_count FROM requests WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2',
    [user.id, HISTORY_LIMIT],
  )
  send(res, 200, { items: rows.map(summary) })
}

async function getHistory(res: ServerResponse, user: User, id: number) {
  const [row] = await (await getDb()).query<HistoryRow & { result_json: string }>(
    'SELECT id, created_at, input_json, recipe_count, top_recipes, ai_count, result_json FROM requests WHERE id = $1 AND user_id = $2',
    [id, user.id],
  )
  if (!row) throw new HttpError(404, 'not_found')
  send(res, 200, { item: summary(row), result: JSON.parse(row.result_json) })
}

async function deleteHistory(res: ServerResponse, user: User, id: number) {
  const deleted = await (await getDb()).query('DELETE FROM requests WHERE id = $1 AND user_id = $2 RETURNING id', [id, user.id])
  if (!deleted.length) throw new HttpError(404, 'not_found')
  send(res, 204)
}

// ---------- router ----------

const ROUTE_RE = /\/api\/(auth\/(?:signup|signin|signout|me|2fa\/(?:verify|setup|enable|disable))|history)(?:\/(\d{1,15}))?$/

/** Node-style handler for /api/auth/* and /api/history*. Returns true if it handled the request. */
export async function handleAccountRequest(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const path = (req.url ?? '').split('?')[0].replace(/\/+$/, '')
  const m = path.match(ROUTE_RE)
  if (!m) return false
  const [, route, idStr] = m
  const id = idStr ? Number(idStr) : null
  const method = req.method ?? 'GET'
  const is = (r: string, verb: string) => route === r && method === verb
  try {
    if (is('auth/me', 'GET')) {
      await getDb() // no database configured -> 503, so the app hides accounts
      const user = await currentUser(req)
      send(res, 200, { user: user ? publicUser(user) : null })
    } else if (is('auth/signup', 'POST')) await signUp(req, res)
    else if (is('auth/signin', 'POST')) await signIn(req, res)
    else if (is('auth/2fa/verify', 'POST')) await verifySecondStep(req, res)
    else if (is('auth/signout', 'POST')) await signOut(req, res)
    else if (is('auth/2fa/setup', 'POST')) await setupTwoFactor(res, await requireUser(req))
    else if (is('auth/2fa/enable', 'POST')) await enableTwoFactor(req, res, await requireUser(req))
    else if (is('auth/2fa/disable', 'POST')) await disableTwoFactor(req, res, await requireUser(req))
    else if (route === 'history' && id === null && method === 'GET') await listHistory(res, await requireUser(req))
    else if (route === 'history' && id === null && method === 'POST') await saveHistory(req, res, await requireUser(req))
    else if (route === 'history' && id !== null && method === 'GET') await getHistory(res, await requireUser(req), id)
    else if (route === 'history' && id !== null && method === 'DELETE') await deleteHistory(res, await requireUser(req), id)
    else throw new HttpError(405, 'method_not_allowed')
  } catch (e) {
    let err: HttpError
    if (e instanceof HttpError) err = e
    else if (e instanceof DbNotConfigured) err = new HttpError(503, 'not_configured')
    else {
      console.error('[api/account]', e)
      err = new HttpError(500, 'server_error')
    }
    if (!res.headersSent) send(res, err.status, { error: err.code })
  }
  return true
}
