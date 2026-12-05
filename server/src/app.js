import express from 'express';
import { fileURLToPath } from 'node:url';
import {
  createLink,
  getLink,
  listLinks,
  resolveAndCountLink,
  InputValidationError
} from './services/linkService.js';
import { ShortCodeConflictError, ShortCodeValidationError } from './utils/validateShortCode.js';

const clientDistPath = fileURLToPath(new URL('../../client/dist/', import.meta.url));

export function createApp({ database, publicBaseUrl = 'http://localhost:5001', serveClient = true }) {
  const app = express();
  const normalizedBaseUrl = publicBaseUrl.replace(/\/+$/, '');

  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok' });
  });

  app.get('/api/links', async (_request, response, next) => {
    try {
      response.json({ links: await listLinks(database, normalizedBaseUrl) });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/links', async (request, response, next) => {
    try {
      const link = await createLink(
        database,
        request.body?.originalUrl,
        normalizedBaseUrl,
        request.body?.customCode
      );
      response.status(201).json({ success: true, ...link });
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/links/:shortCode', async (request, response, next) => {
    try {
      const link = await getLink(database, request.params.shortCode, normalizedBaseUrl);
      if (!link) {
        response.status(404).json({ error: 'That short link does not exist.', code: 'LINK_NOT_FOUND' });
        return;
      }

      response.json(link);
    } catch (error) {
      next(error);
    }
  });

  const redirect = async (request, response, next) => {
    if (!/^[A-Za-z0-9_-]{3,30}$/.test(request.params.shortCode)) {
      response.status(404).type('text').send('Short link not found.');
      return;
    }

    try {
      const destination = await resolveAndCountLink(database, request.params.shortCode);
      if (!destination) {
        response.status(404).type('text').send('Short link not found.');
        return;
      }

      response.redirect(302, destination);
    } catch (error) {
      next(error);
    }
  };

  app.get('/api/redirect/:shortCode', redirect);

  if (serveClient) {
    app.use(express.static(clientDistPath, { index: 'index.html' }));
  }

  app.get('/:shortCode', redirect);

  app.use('/api', (_request, response) => {
    response.status(404).json({ error: 'API route not found.', code: 'ROUTE_NOT_FOUND' });
  });

  app.use((_request, response) => {
    response.status(404).type('text').send('Page not found.');
  });

  app.use((error, _request, response, _next) => {
    if (error instanceof ShortCodeValidationError || error instanceof ShortCodeConflictError) {
      response.status(error.status).json({ error: error.message, code: error.code });
      return;
    }

    if (error instanceof InputValidationError) {
      response.status(error.status).json({ error: error.message, code: error.code });
      return;
    }

    if (error?.type === 'entity.parse.failed') {
      response.status(400).json({ error: 'Request body must be valid JSON.', code: 'INVALID_JSON' });
      return;
    }

    if (error?.type === 'entity.too.large') {
      response.status(413).json({ error: 'Request body is too large.', code: 'PAYLOAD_TOO_LARGE' });
      return;
    }

    console.error('Request failed:', error);
    response.status(500).json({ error: 'Something went wrong. Please try again.', code: 'INTERNAL_ERROR' });
  });

  return app;
}
