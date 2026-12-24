import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { DATA_DIR } from './env.ts';

fs.mkdirSync(DATA_DIR, { recursive: true });
export const db = new DatabaseSync(path.join(DATA_DIR, 'dduxui.db'));
db.exec(`
PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS standards (id TEXT PRIMARY KEY, name TEXT NOT NULL, theme TEXT NOT NULL, overrides TEXT NOT NULL DEFAULT '{}', templates TEXT NOT NULL DEFAULT '[]', rules TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, name TEXT NOT NULL, path TEXT NOT NULL UNIQUE, standard TEXT, installed INTEGER, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS exports (id TEXT PRIMARY KEY, kind TEXT NOT NULL, standard TEXT NOT NULL, target TEXT, files INTEGER NOT NULL, bytes INTEGER NOT NULL, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS chats (id TEXT PRIMARY KEY, title TEXT NOT NULL, member TEXT NOT NULL, project TEXT, standard TEXT, created INTEGER NOT NULL, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY, chat TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE, role TEXT NOT NULL, text TEXT NOT NULL, meta TEXT NOT NULL DEFAULT '{}', created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS actions (id TEXT PRIMARY KEY, chat TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE, member TEXT NOT NULL, project TEXT NOT NULL, reason TEXT NOT NULL, files TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', result TEXT, created INTEGER NOT NULL, decided INTEGER);
CREATE INDEX IF NOT EXISTS messages_chat ON messages(chat, created);
`);
export type Row = Record<string, any>;
export const uid = () => crypto.randomBytes(8).toString('hex');
export const now = () => Date.now();
export const all = (sql: string, ...p: SQLInputValue[]): Row[] => db.prepare(sql).all(...p);
export const get = (sql: string, ...p: SQLInputValue[]): Row | undefined => db.prepare(sql).get(...p);
export const run = (sql: string, ...p: SQLInputValue[]) => db.prepare(sql).run(...p);
/** Column names come from our own code, never from a request. */
export function insert(table: string, row: Row): Row { const k = Object.keys(row); run(`INSERT INTO ${table} (${k.join(',')}) VALUES (${k.map(() => '?').join(',')})`, ...k.map((x) => row[x] ?? null)); return row; }
export const setting = (key: string, fallback: string): string => (get('SELECT value FROM settings WHERE key = ?', key)?.value as string) ?? fallback;
export const setSetting = (key: string, value: string) => run('INSERT INTO settings VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, value);
