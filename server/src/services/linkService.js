import { randomBytes } from 'node:crypto';
import { InputValidationError, validateOriginalUrl } from '../utils/validateUrl.js';
import { normalizeCustomCode, ShortCodeConflictError } from '../utils/validateShortCode.js';

const MAX_CODE_ATTEMPTS = 5;

function generateShortCode() {
  return randomBytes(9).toString('base64url');
}

function toLink(row, publicBaseUrl) {
  return {
    shortCode: row.short_code,
    shortUrl: `${publicBaseUrl}/${row.short_code}`,
    originalUrl: row.original_url,
    clickCount: Number(row.click_count),
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    isCustom: Boolean(row.is_custom)
  };
}

async function saveLink(database, shortCode, originalUrl, publicBaseUrl, isCustom) {
  try {
    await database.insertLink(shortCode, originalUrl, new Date().toISOString(), isCustom);
  } catch (error) {
    if (await database.codeExists(shortCode)) return null;
    throw error;
  }

  const row = await database.findLink(shortCode);
  if (!row) {
    throw new Error('The saved link could not be retrieved.');
  }
  return toLink(row, publicBaseUrl);
}

export async function createLink(database, value, publicBaseUrl, requestedCustomCode, codeGenerator = generateShortCode) {
  const originalUrl = validateOriginalUrl(value);

  if (requestedCustomCode !== undefined) {
    const shortCode = normalizeCustomCode(requestedCustomCode);
    if (await database.codeExists(shortCode)) {
      throw new ShortCodeConflictError();
    }

    const link = await saveLink(database, shortCode, originalUrl, publicBaseUrl, true);
    if (!link) throw new ShortCodeConflictError();
    return link;
  }

  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt += 1) {
    const shortCode = codeGenerator();

    if (!/^[A-Za-z0-9_-]{8,32}$/.test(shortCode)) {
      throw new Error('The short-code generator returned an invalid code.');
    }

    const link = await saveLink(database, shortCode, originalUrl, publicBaseUrl, false);
    if (link) return link;
  }

  throw new Error('Could not generate a unique short code. Please try again.');
}

export async function listLinks(database, publicBaseUrl) {
  const rows = await database.listLinks();
  return rows.map((row) => toLink(row, publicBaseUrl));
}

export async function getLink(database, shortCode, publicBaseUrl) {
  const row = await database.findLink(shortCode);
  return row ? toLink(row, publicBaseUrl) : null;
}

export function resolveAndCountLink(database, shortCode) {
  return database.incrementClick(shortCode);
}

export { InputValidationError };
