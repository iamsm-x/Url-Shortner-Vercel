export class InputValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'InputValidationError';
    this.status = 400;
    this.code = 'INVALID_URL';
  }
}

export function validateOriginalUrl(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new InputValidationError('Enter a URL to shorten.');
  }

  const normalizedUrl = value.trim();
  let parsedUrl;

  try {
    parsedUrl = new URL(normalizedUrl);
  } catch {
    throw new InputValidationError('Enter a complete, valid URL, including http:// or https://.');
  }

  if (!['http:', 'https:'].includes(parsedUrl.protocol) || !parsedUrl.hostname) {
    throw new InputValidationError('Only HTTP and HTTPS URLs can be shortened.');
  }

  return normalizedUrl;
}
