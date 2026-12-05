async function request(path, options) {
  let response;

  try {
    response = await fetch(path, options);
  } catch {
    throw new Error('Could not reach SHRINKR. Check your connection and try again.');
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error('The server returned an unexpected response. Please try again.');
  }

  if (!response.ok) {
    throw new Error(payload.error ?? 'The request could not be completed. Please try again.');
  }

  return payload;
}

export function getLinks() {
  return request('/api/links');
}

export function createLink(originalUrl, customCode) {
  const body = { originalUrl };
  if (customCode) body.customCode = customCode;

  return request('/api/links', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });
}
