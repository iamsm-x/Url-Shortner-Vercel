import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

const projectRoot = fileURLToPath(new URL('../../../', import.meta.url));

export function createDatabase(databasePath = process.env.DATABASE_PATH ?? 'server/data/shrinkr.sqlite') {
  const resolvedPath = databasePath === ':memory:'
    ? databasePath
    : path.resolve(projectRoot, databasePath);

  if (resolvedPath !== ':memory:') {
    mkdirSync(path.dirname(resolvedPath), { recursive: true });
  }

  const database = new Database(resolvedPath);
  database.pragma('journal_mode = WAL');
  database.pragma('busy_timeout = 5000');
  database.exec(`
    CREATE TABLE IF NOT EXISTS links (
      id INTEGER PRIMARY KEY,
      short_code TEXT NOT NULL UNIQUE,
      original_url TEXT NOT NULL,
      created_at TEXT NOT NULL,
      click_count INTEGER NOT NULL DEFAULT 0 CHECK (click_count >= 0),
      is_custom INTEGER NOT NULL DEFAULT 0 CHECK (is_custom IN (0, 1))
    );
    CREATE INDEX IF NOT EXISTS links_created_at_idx ON links(created_at DESC);
  `);
  const columns = database.pragma('table_info(links)');
  if (!columns.some((column) => column.name === 'is_custom')) {
    database.exec('ALTER TABLE links ADD COLUMN is_custom INTEGER NOT NULL DEFAULT 0 CHECK (is_custom IN (0, 1))');
  }
  database.exec('CREATE UNIQUE INDEX IF NOT EXISTS links_short_code_lower_idx ON links(lower(short_code))');

  return database;
}

export function createSqliteStore(database) {
  const insertLink = database.prepare(`
    INSERT INTO links (short_code, original_url, created_at, click_count, is_custom)
    VALUES (?, ?, ?, 0, ?)
  `);
  const findCode = database.prepare('SELECT 1 FROM links WHERE lower(short_code) = lower(?)');
  const findLink = database.prepare('SELECT * FROM links WHERE short_code = ?');
  const findLinks = database.prepare('SELECT * FROM links ORDER BY created_at DESC, id DESC');
  const incrementClick = database.prepare(`
    UPDATE links
    SET click_count = click_count + 1
    WHERE short_code = ?
    RETURNING original_url
  `);

  return {
    insertLink: (shortCode, originalUrl, createdAt, isCustom) =>
      insertLink.run(shortCode, originalUrl, createdAt, Number(isCustom)),
    codeExists: (shortCode) => Boolean(findCode.get(shortCode)),
    findLink: (shortCode) => findLink.get(shortCode) ?? null,
    listLinks: () => findLinks.all(),
    incrementClick: (shortCode) => incrementClick.get(shortCode)?.original_url ?? null,
    close: () => database.close()
  };
}
