import { useState } from 'react';

const reservedCodes = new Set([
  'api',
  'admin',
  'dashboard',
  'login',
  'register',
  'settings',
  'health'
]);

function validateUrl(value) {
  if (!value.trim()) return 'Add a URL before you shorten it.';

  try {
    const parsedUrl = new URL(value.trim());
    if (!['http:', 'https:'].includes(parsedUrl.protocol) || !parsedUrl.hostname) {
      return 'Use a complete URL that starts with http:// or https://.';
    }
  } catch {
    return 'Use a complete URL that starts with http:// or https://.';
  }

  return '';
}

function validateCustomCode(value) {
  const code = value.trim().toLowerCase();
  if (!code) return '';
  if (code.length < 3) return 'Custom short codes must be at least 3 characters.';
  if (code.length > 30) return 'Custom short codes cannot be longer than 30 characters.';
  if (!/^[a-z0-9_-]+$/.test(code)) {
    return 'Use only letters, numbers, hyphens, and underscores.';
  }
  if (reservedCodes.has(code)) return 'That short code is reserved. Please choose another one.';
  return '';
}

export default function ShortenForm({ onCreate, pending }) {
  const [value, setValue] = useState('');
  const [customCode, setCustomCode] = useState('');
  const [validationError, setValidationError] = useState('');
  const [customCodeError, setCustomCodeError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    const error = validateUrl(value);
    const codeError = validateCustomCode(customCode);
    setValidationError(error);
    setCustomCodeError(codeError);
    if (error || codeError) return;

    const created = await onCreate(value.trim(), customCode.trim().toLowerCase());
    if (created) {
      setValue('');
      setCustomCode('');
    }
  }

  function handleChange(event) {
    setValue(event.target.value);
    if (validationError) setValidationError('');
  }

  function handleCustomCodeChange(event) {
    setCustomCode(event.target.value);
    if (customCodeError) setCustomCodeError('');
  }

  const normalizedCode = customCode.trim().toLowerCase();
  const previewBase = (import.meta.env.VITE_PUBLIC_BASE_URL || window.location.origin).replace(/\/+$/, '');
  const previewUrl = normalizedCode && !validateCustomCode(customCode)
    ? `${previewBase}/${normalizedCode}`
    : '';

  return (
    <form className="shorten-form" onSubmit={handleSubmit} noValidate>
      <label htmlFor="long-url">Paste your long URL</label>
      <div className={`input-row${validationError ? ' has-error' : ''}`}>
        <span className="input-icon" aria-hidden="true">↗</span>
        <input
          id="long-url"
          name="url"
          type="url"
          inputMode="url"
          autoComplete="url"
          placeholder="https://example.com/your/very/long/link"
          value={value}
          onChange={handleChange}
          aria-invalid={Boolean(validationError)}
          aria-describedby={validationError ? 'url-error' : undefined}
        />
        <button className="primary-button" type="submit" disabled={pending}>
          {pending ? <><span className="spinner" aria-hidden="true" /> Shortening</> : <>Make it short <span aria-hidden="true">→</span></>}
        </button>
      </div>
      {validationError && <p className="field-error" id="url-error">{validationError}</p>}
      <label className="custom-code-label" htmlFor="custom-code">Choose a custom short code <span>Optional</span></label>
      <div className={`custom-code-row${customCodeError ? ' has-error' : ''}`}>
        <span className="custom-code-prefix" aria-hidden="true">/</span>
        <input
          id="custom-code"
          name="customCode"
          type="text"
          autoComplete="off"
          spellCheck="false"
          placeholder="Enter your preferred short code (optional)"
          value={customCode}
          onChange={handleCustomCodeChange}
          aria-invalid={Boolean(customCodeError)}
          aria-describedby={customCodeError ? 'custom-code-error' : 'custom-code-hint'}
        />
      </div>
      {customCodeError
        ? <p className="field-error" id="custom-code-error">{customCodeError}</p>
        : <p className="custom-code-hint" id="custom-code-hint">3–30 characters: letters, numbers, hyphens, or underscores.</p>}
      <p className="short-url-preview" aria-live="polite">
        <span>{previewUrl ? 'Your short link' : 'Automatic link'}</span>
        <strong>{previewUrl || 'A random code will be created for you.'}</strong>
      </p>
    </form>
  );
}
