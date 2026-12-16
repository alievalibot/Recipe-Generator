/**
 * Database access for accounts, sessions, 2FA and history.
 *
 * - DATABASE_URL (or POSTGRES_URL) set -> Postgres. This is what runs on Vercel: connect a Neon
 *   database from the Vercel Marketplace and it sets DATABASE_URL (pooled) for you.
 * - Not set -> a local SQLite file (Node's built-in node:sqlite), so `npm run dev` works with no setup.
 *   File: data/recipe-generator.db, or DATABASE_PATH.
 *
 * All SQL is written once with $1, $2… placeholders and runs on both.
 */

export interface Db {
  kind: 'postgres' | 'sqlite'
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>
}

export class DbNotConfigured extends Error {}

// {{ID}} is the only part of the schema that differs between the two databases.
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id               {{ID}},
    email            TEXT NOT NULL UNIQUE,
    password_hash    TEXT NOT NULL,
    created_at       BIGINT NOT NULL,
    totp_secret      TEXT,
    totp_pending     TEXT,
    totp_last_step   BIGINT
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at BIGINT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

  -- Issued after a correct password when 2FA is on; exchanged for a session with a valid code.
  CREATE TABLE IF NOT EXISTS mfa_tickets (
    token_hash TEXT PRIMARY KEY,
    user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at BIGINT NOT NULL,
    attempts   INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS recovery_codes (
    id        {{ID}},
    user_id   BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    code_hash TEXT NOT NULL,
    used_at   BIGINT
  );
  CREATE INDEX IF NOT EXISTS recovery_codes_user ON recovery_codes(user_id);

  -- Failed sign-in / 2FA attempts, for rate limiting that works across serverless instances.
  CREATE TABLE IF NOT EXISTS auth_failures (
    key TEXT NOT NULL,
    at  BIGINT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS auth_failures_key ON auth_failures(key, at);

  -- One row per generation: what the user asked for and what they got back.
  CREATE TABLE IF NOT EXISTS requests (
    id           {{ID}},
    user_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at   BIGINT NOT NULL,
    input_json   TEXT NOT NULL,
    recipe_count INTEGER NOT NULL,
    top_recipes  TEXT NOT NULL,
    ai_count     INTEGER NOT NULL,
    result_json  TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS requests_user_time ON requests(user_id, created_at DESC);
`

// Columns added after the first release, for databases created by an earlier version.
const ADDED_COLUMNS = ['totp_secret TEXT', 'totp_pending TEXT', 'totp_last_step BIGINT']

let ready: Promise<Db> | null = null

export function getDb(): Promise<Db> {
  ready ??= open().catch((e) => {
    ready = null // retry on the next request
    throw e
  })
  return ready
}

async function open(): Promise<Db> {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL
  if (url) return openPostgres(url)
  // Serverless file systems are read-only and temporary: never fall back to SQLite there.
  if (process.env.VERCEL) throw new DbNotConfigured('DATABASE_URL is not set')
  return openSqlite()
}

async function openPostgres(url: string): Promise<Db> {
  const { default: postgres } = await import('postgres')
  const sql = postgres(url, {
    // Neon's pooled URL goes through PgBouncer (transaction mode), which can't keep prepared statements.
    prepare: false,
    max: process.env.VERCEL ? 1 : 5,
    idle_timeout: 20,
    connect_timeout: 10,
    onnotice: () => {},
  })
  const db: Db = {
    kind: 'postgres',
    query: async <T>(text: string, params: unknown[] = []) => (await sql.unsafe(text, params as never[])) as unknown as T[],
  }
  const schema = SCHEMA.replaceAll('{{ID}}', 'BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY')
  try {
    await sql.unsafe(schema).simple()
  } catch {
    // Two cold starts creating the schema at once can collide; the second try sees the tables.
    await sql.unsafe(schema).simple()
  }
  for (const col of ADDED_COLUMNS) await sql.unsafe(`ALTER TABLE users ADD COLUMN IF NOT EXISTS ${col}`)
  return db
}

async function openSqlite(): Promise<Db> {
  const { mkdirSync } = await import('node:fs')
  const { dirname, resolve } = await import('node:path')
  const { DatabaseSync } = await import('node:sqlite')
  const file = resolve(process.env.DATABASE_PATH || resolve(import.meta.dirname, '../data/recipe-generator.db'))
  mkdirSync(dirname(file), { recursive: true })
  const sqlite = new DatabaseSync(file)
  sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;')
  sqlite.exec(SCHEMA.replaceAll('{{ID}}', 'INTEGER PRIMARY KEY'))
  for (const col of ADDED_COLUMNS) {
    try {
      sqlite.exec(`ALTER TABLE users ADD COLUMN ${col}`)
    } catch {
      // column already exists
    }
  }
  return {
    kind: 'sqlite',
    // $1 -> ?1: SQLite's numbered parameters bind in the same order.
    query: async <T>(text: string, params: unknown[] = []) =>
      sqlite.prepare(text.replace(/\$(\d+)/g, '?$1')).all(...(params as never[])) as unknown as T[],
  }
}
