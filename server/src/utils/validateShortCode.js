const RESERVED_CODES = new Set([
  'api',
  'admin',
  'dashboard',
  'login',
  'register',
  'settings',
  'health'
]);

export class ShortCodeValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ShortCodeValidationError';
    this.status = 400;
    this.code = 'INVALID_SHORT_CODE';
  }
}

export class ShortCodeConflictError extends Error {
  constructor() {
    super('This short code is already taken. Try another one.');
    this.name = 'ShortCodeConflictError';
    this.status = 409;
    this.code = 'SHORT_CODE_TAKEN';
  }
}

export function normalizeCustomCode(value) {
  if (typeof value !== 'string') {
    throw new ShortCodeValidationError('Enter a valid custom short code.');
  }

  const shortCode = value.trim().toLowerCase();
  if (!shortCode) {
    throw new ShortCodeValidationError('Enter a custom short code or leave the field blank for an automatic code.');
  }
  if (shortCode.length < 3) {
    throw new ShortCodeValidationError('Custom short codes must be at least 3 characters.');
  }
  if (shortCode.length > 30) {
    throw new ShortCodeValidationError('Custom short codes cannot be longer than 30 characters.');
  }
  if (!/^[a-z0-9_-]+$/.test(shortCode)) {
    throw new ShortCodeValidationError('Use only letters, numbers, hyphens, and underscores in a custom code.');
  }
  if (RESERVED_CODES.has(shortCode)) {
    throw new ShortCodeValidationError('That short code is reserved. Please choose another one.');
  }

  return shortCode;
}
