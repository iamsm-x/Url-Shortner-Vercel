import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { createDatabase, createSqliteStore } from './config/database.js';
import { createPostgresStore } from './config/postgres.js';

config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

const port = Number.parseInt(process.env.PORT ?? '5001', 10);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be a valid TCP port between 1 and 65535.');
}

const publicBaseUrl = process.env.PUBLIC_BASE_URL ?? `http://localhost:${port}`;
const parsedBaseUrl = new URL(publicBaseUrl);
if (!['http:', 'https:'].includes(parsedBaseUrl.protocol)) {
  throw new Error('PUBLIC_BASE_URL must use HTTP or HTTPS.');
}

const store = process.env.DATABASE_URL
  ? await createPostgresStore(process.env.DATABASE_URL)
  : createSqliteStore(createDatabase());
const app = createApp({ database: store, publicBaseUrl });
const server = app.listen(port, () => {
  console.log(`SHRINKR is listening on port ${port}.`);
});

server.on('error', async (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${port} is already in use. Choose another PORT in .env and update PUBLIC_BASE_URL to match.`);
  } else {
    console.error('SHRINKR could not start:', error);
  }
  await store.close();
  process.exitCode = 1;
});
function shutdown() {
  server.close(async () => {
    await store.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
