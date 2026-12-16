/**
 * SQLite database (Node's built-in node:sqlite, no extra dependency).
 * File: data/recipe-generator.db by default, or DATABASE_PATH.
 * Opened lazily on the first API call, so `vite build` never touches it.
 */
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

let db: DatabaseSync | null = null

export function getDb(): DatabaseSync {
  if (db) return db
  const file = resolve(process.env.DATABASE_PATH || resolve(import.meta.dirname, '../data/recipe-generator.db'))
  mkdirSync(dirname(file), { recursive: true })
  db = new DatabaseSync(file)
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id            INTEGER PRIMARY KEY,
      email         TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at    INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

    -- One row per generation: what the user asked for and what they got back.
    CREATE TABLE IF NOT EXISTS requests (
      id           INTEGER PRIMARY KEY,
      user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at   INTEGER NOT NULL,
      input_json   TEXT NOT NULL,
      recipe_count INTEGER NOT NULL,
      top_recipes  TEXT NOT NULL,
      ai_count     INTEGER NOT NULL,
      result_json  TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS requests_user_time ON requests(user_id, created_at DESC);
  `)
  return db
}
