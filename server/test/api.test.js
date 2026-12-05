import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { createDatabase, createSqliteStore } from '../src/config/database.js';
import { createApp } from '../src/app.js';
import { createLink, resolveAndCountLink } from '../src/services/linkService.js';
import { validateOriginalUrl } from '../src/utils/validateUrl.js';

const database = createDatabase(':memory:');
const store = createSqliteStore(database);
const server = createServer(createApp({
  database: store,
  publicBaseUrl: 'http://localhost:5001',
  serveClient: false
}));
let baseUrl;

before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.close();
  store.close();
});

test('validates and trims HTTP and HTTPS URLs, rejecting invalid protocols and input', () => {
  assert.equal(validateOriginalUrl('  https://example.com/a  '), 'https://example.com/a');
  assert.equal(validateOriginalUrl('http://example.com'), 'http://example.com');
  assert.throws(() => validateOriginalUrl(''), /Enter a URL/);
  assert.throws(() => validateOriginalUrl('not a url'), /complete, valid URL/);
  assert.throws(() => validateOriginalUrl('javascript:alert(1)'), /Only HTTP and HTTPS/);
});

test('creates persisted links, lists them, and returns metadata', async () => {
  const created = await fetch(`${baseUrl}/api/links`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ originalUrl: '  https://example.com/a?b=1  ' })
  });

  assert.equal(created.status, 201);
  const link = await created.json();
  assert.equal(link.success, true);
  assert.match(link.shortCode, /^[A-Za-z0-9_-]{8,32}$/);
  assert.equal(link.shortUrl, `http://localhost:5001/${link.shortCode}`);
  assert.equal(link.originalUrl, 'https://example.com/a?b=1');
  assert.equal(link.clickCount, 0);
  assert.equal(link.isCustom, false);

  const listed = await fetch(`${baseUrl}/api/links`);
  const { success: _success, ...storedLink } = link;
  assert.deepEqual((await listed.json()).links, [storedLink]);

  const metadata = await fetch(`${baseUrl}/api/links/${link.shortCode}`);
  assert.equal((await metadata.json()).originalUrl, link.originalUrl);
});

test('creates normalized custom codes, returns a conflict for duplicates, and redirects them', async () => {
  const created = await fetch(`${baseUrl}/api/links`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      originalUrl: 'https://example.com/video',
      customCode: '  My-YouTube_Video  '
    })
  });
  assert.equal(created.status, 201);
  const link = await created.json();
  assert.equal(link.success, true);
  assert.equal(link.shortCode, 'my-youtube_video');
  assert.equal(link.shortUrl, 'http://localhost:5001/my-youtube_video');
  assert.equal(link.isCustom, true);

  const duplicate = await fetch(`${baseUrl}/api/links`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ originalUrl: 'https://another.example', customCode: 'MY-YOUTUBE_VIDEO' })
  });
  assert.equal(duplicate.status, 409);
  assert.equal((await duplicate.json()).error, 'This short code is already taken. Try another one.');

  const redirect = await fetch(`${baseUrl}/my-youtube_video`, { redirect: 'manual' });
  assert.equal(redirect.status, 302);
  assert.equal(redirect.headers.get('location'), link.originalUrl);
  const metadata = await fetch(`${baseUrl}/api/links/${link.shortCode}`);
  assert.equal((await metadata.json()).clickCount, 1);
});

test('accepts custom codes at both length boundaries', async () => {
  for (const customCode of ['Abc', 'a'.repeat(30)]) {
    const response = await fetch(`${baseUrl}/api/links`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ originalUrl: 'https://example.com', customCode })
    });
    assert.equal(response.status, 201);
    const link = await response.json();
    assert.equal(link.shortCode, customCode.toLowerCase());
  }
});

test('rejects invalid custom codes and explicitly submitted empty codes', async () => {
  const invalidCodes = [
    ['ab', /at least 3/],
    ['a'.repeat(31), /longer than 30/],
    ['two words', /only letters, numbers, hyphens, and underscores/],
    ['bad!', /only letters, numbers, hyphens, and underscores/],
    ['my/code', /only letters, numbers, hyphens, and underscores/],
    ['', /Enter a custom short code/]
  ];

  for (const [customCode, message] of invalidCodes) {
    const response = await fetch(`${baseUrl}/api/links`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ originalUrl: 'https://example.com', customCode })
    });
    assert.equal(response.status, 400, `expected ${JSON.stringify(customCode)} to be rejected`);
    const payload = await response.json();
    assert.equal(payload.code, 'INVALID_SHORT_CODE');
    assert.match(payload.error, message);
  }

  for (const customCode of ['api', 'admin', 'dashboard', 'login', 'register', 'settings', 'health']) {
    const response = await fetch(`${baseUrl}/api/links`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ originalUrl: 'https://example.com', customCode: ` ${customCode.toUpperCase()} ` })
    });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /reserved/);
  }

  const automatic = await fetch(`${baseUrl}/api/links`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ originalUrl: 'https://example.com/automatic', customCode: '   ' })
  });
  assert.equal(automatic.status, 400, 'explicit whitespace-only code is not an omitted optional field');
});

test('allows only one concurrent claim for a custom short code', async () => {
  const requests = ['https://first.example', 'https://second.example'].map((originalUrl) =>
    fetch(`${baseUrl}/api/links`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ originalUrl, customCode: 'shared-code' })
    })
  );
  const responses = await Promise.all(requests);
  assert.deepEqual(responses.map((response) => response.status).sort(), [201, 409]);
  const links = await fetch(`${baseUrl}/api/links`);
  assert.equal((await links.json()).links.filter((link) => link.shortCode === 'shared-code').length, 1);
});

test('rejects invalid URLs and malformed JSON with useful client errors', async () => {
  const invalidUrl = await fetch(`${baseUrl}/api/links`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ originalUrl: 'ftp://example.com' })
  });
  assert.equal(invalidUrl.status, 400);
  assert.equal((await invalidUrl.json()).code, 'INVALID_URL');

  const malformedJson = await fetch(`${baseUrl}/api/links`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{"originalUrl":'
  });
  assert.equal(malformedJson.status, 400);
  assert.equal((await malformedJson.json()).code, 'INVALID_JSON');
});

test('redirects only stored destinations and atomically counts successful resolutions', async () => {
  const created = await fetch(`${baseUrl}/api/links`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ originalUrl: 'https://destination.example/path' })
  });
  const link = await created.json();

  const redirects = await Promise.all(
    Array.from({ length: 12 }, () => fetch(`${baseUrl}/${link.shortCode}`, { redirect: 'manual' }))
  );
  assert.ok(redirects.every((response) =>
    response.status === 302 && response.headers.get('location') === link.originalUrl
  ));

  const refreshed = await fetch(`${baseUrl}/api/links/${link.shortCode}`);
  assert.equal((await refreshed.json()).clickCount, 12);

  const rewrittenRedirect = await fetch(`${baseUrl}/api/redirect/${link.shortCode}`, { redirect: 'manual' });
  assert.equal(rewrittenRedirect.status, 302);
  assert.equal(rewrittenRedirect.headers.get('location'), link.originalUrl);

  const afterRewrite = await fetch(`${baseUrl}/api/links/${link.shortCode}`);
  assert.equal((await afterRewrite.json()).clickCount, 13);

  const unknown = await fetch(`${baseUrl}/unknown01`, { redirect: 'manual' });
  assert.equal(unknown.status, 404);
  assert.equal(unknown.headers.get('location'), null);
});

test('retries short-code collisions and enforces a unique stored code', async () => {
  const codeGenerator = (() => {
    const codes = ['existing01', 'freshcode1'];
    return () => codes.shift();
  })();
  const first = await createLink(store, 'https://one.example', 'http://localhost:5001', undefined, () => 'existing01');
  const second = await createLink(store, 'https://two.example', 'http://localhost:5001', undefined, codeGenerator);

  assert.equal(second.shortCode, 'freshcode1');
  assert.notEqual(first.shortCode, second.shortCode);
});

test('migrates existing SQLite records without changing their short codes', () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'shrinkr-legacy-'));
  const databasePath = path.join(directory, 'links.sqlite');

  try {
    const legacyDatabase = new Database(databasePath);
    legacyDatabase.exec(`
      CREATE TABLE links (
        id INTEGER PRIMARY KEY,
        short_code TEXT NOT NULL UNIQUE,
        original_url TEXT NOT NULL,
        created_at TEXT NOT NULL,
        click_count INTEGER NOT NULL DEFAULT 0 CHECK (click_count >= 0)
      );
      INSERT INTO links (short_code, original_url, created_at, click_count)
      VALUES ('OldCode12', 'https://legacy.example/path', '2026-01-01T00:00:00.000Z', 7);
    `);
    legacyDatabase.close();

    const migratedDatabase = createDatabase(databasePath);
    const migratedStore = createSqliteStore(migratedDatabase);
    try {
      const link = migratedDatabase.prepare('SELECT * FROM links WHERE short_code = ?').get('OldCode12');
      assert.equal(link.original_url, 'https://legacy.example/path');
      assert.equal(link.click_count, 7);
      assert.equal(link.is_custom, 0);
      assert.equal(migratedStore.codeExists('oldcode12'), true);
      assert.equal(migratedStore.incrementClick('OldCode12'), 'https://legacy.example/path');
      assert.equal(
        migratedDatabase.prepare('SELECT click_count FROM links WHERE short_code = ?').get('OldCode12').click_count,
        8
      );
    } finally {
      migratedStore.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('keeps links and click counts across database reopen', async () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'shrinkr-test-'));
  const databasePath = path.join(directory, 'links.sqlite');

  try {
    const firstDatabase = createDatabase(databasePath);
    const firstStore = createSqliteStore(firstDatabase);
    const link = await createLink(firstStore, 'https://persist.example/path', 'http://localhost:5001');
    assert.equal(await resolveAndCountLink(firstStore, link.shortCode), 'https://persist.example/path');
    firstStore.close();

    const reopenedDatabase = createDatabase(databasePath);
    try {
      const savedLink = reopenedDatabase
        .prepare('SELECT short_code, original_url, click_count FROM links')
        .get();
      assert.equal(savedLink.short_code, link.shortCode);
      assert.equal(savedLink.original_url, link.originalUrl);
      assert.equal(savedLink.click_count, 1);
    } finally {
      reopenedDatabase.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
