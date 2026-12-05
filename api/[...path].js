import { createApp } from '../server/src/app.js';
import { createPostgresStore } from '../server/src/config/postgres.js';

const deploymentHost = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;
if (!process.env.PUBLIC_BASE_URL && !deploymentHost) {
  throw new Error('PUBLIC_BASE_URL or a Vercel deployment URL is required.');
}

const publicBaseUrl = process.env.PUBLIC_BASE_URL
  ? process.env.PUBLIC_BASE_URL.replace(/\/+$/, '')
  : `https://${deploymentHost}`;

const database = await createPostgresStore(process.env.DATABASE_URL);
const app = createApp({
  database,
  publicBaseUrl,
  serveClient: false
});

export default app;
