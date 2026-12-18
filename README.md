# SHRINKR

SHRINKR turns long HTTP(S) URLs into short, shareable links. A React interface talks to an Express API, which validates destinations, accepts an optional custom code or generates a cryptographically random code, and stores link records and click counts. SQLite is the local default; set `DATABASE_URL` to use PostgreSQL locally or in production, including Neon and Vercel. The responsive interface includes the provided URL-sharing hero image and a persistent theme switch with warm gold accents.

## Requirements

- Node.js 20 or newer
- npm 10 or newer

## Run locally

```sh
npm install
```

### 3. Configure environment variables

Create a `.env` file in the repository root using `.env.example` as a reference.

```env
PORT=5001
PUBLIC_BASE_URL=http://localhost:5001
DATABASE_PATH=server/data/shrinkr.sqlite
```

By default, SHRINKR uses SQLite and automatically creates the database file when the application starts.

To use PostgreSQL instead, configure:

```env
DATABASE_URL=your_postgresql_connection_string
```

When `DATABASE_URL` is provided, the backend uses PostgreSQL instead of SQLite.

**Never commit `.env` files, database credentials, or other secrets to GitHub.**

### 4. Run the development server

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The Vite development server reads `PORT` from the root `.env` and proxies API requests to Express on that port (5001 by default, avoiding macOS Control Center's common port-5000 reservation). Without `DATABASE_URL`, the backend creates `server/data/shrinkr.sqlite` on first run; the database directory is excluded from version control.

For a production-style local run:

```bash
npm run build
```

Start the backend:

```bash
npm start
```

Then open the `PUBLIC_BASE_URL` configured in `.env` (default: [http://localhost:5001](http://localhost:5001)).

## Configuration

| Variable | Default | Description |
|---|---|---|
| `PORT` | `5001` | Express listening port |
| `PUBLIC_BASE_URL` | `http://localhost:<PORT>` | Public origin used to construct short URLs; set this to the deployed Express origin |
| `DATABASE_PATH` | `server/data/shrinkr.sqlite` | SQLite database file path; used when `DATABASE_URL` is unset |
| `DATABASE_URL` | — | Optional PostgreSQL pooled connection string; when set, the API uses PostgreSQL instead of SQLite |

Copy `.env.example` to `.env` for local overrides. To connect Neon locally, set `DATABASE_URL` to its pooled connection string; otherwise SQLite is used. If the selected API port is occupied, change `PORT` and make `PUBLIC_BASE_URL` use the same port; the development proxy follows `PORT` automatically. Do not commit `.env` or database files.

## API

- `POST /api/links` — create a link; body: `{"originalUrl":"https://example.com/path"}` for automatic generation, or include `"customCode":"my-example"` to choose a code.
- `GET /api/links` — list persisted links.
- `GET /api/links/:shortCode` — retrieve link metadata.
- `GET /:shortCode` — resolve a stored code, atomically increment its click count, and redirect.
- `GET /api/health` — health check.

Only HTTP and HTTPS destinations are accepted. Redirect destinations always come from the stored record, never from request parameters. Unknown codes return 404. Clicks count successful redirect resolutions, not unique visitors.

Custom codes are trimmed and normalized to lowercase, must be 3–30 characters of letters, numbers, hyphens, or underscores, and cannot use `api`, `admin`, `dashboard`, `login`, `register`, `settings`, or `health`. Invalid codes return `400 INVALID_SHORT_CODE`; taken codes return `409 SHORT_CODE_TAKEN`. Successful POST responses preserve the existing link fields and add `success: true` and `isCustom`; list and metadata responses include `isCustom`.

Example custom-code response:

```json
{
  "success": true,
  "shortCode": "my-example",
  "shortUrl": "https://your-domain.example/my-example",
  "originalUrl": "https://example.com/path",
  "clickCount": 0,
  "createdAt": "2026-12-04T10:00:00.000Z",
  "isCustom": true
}
```

The `links` table adds `is_custom` (`INTEGER 0/1` in SQLite, `BOOLEAN` in PostgreSQL), defaulting to false for existing rows. Both stores use a unique index on `LOWER(short_code)` as well as the existing exact-code uniqueness constraint to prevent case-variant duplicates and concurrent claims.

## Verification

```bash
npm test
```

Build the frontend:

```bash
npm run build
```

The API tests cover automatic and custom link creation, normalization and validation, duplicate and concurrent code claims, legacy SQLite migration, redirects, click counts, and not-found responses.

## Deployment

Deploy the repository as a Node.js service. Set the build command to `npm ci --include=dev && npm run build` and the start command to `npm start`. Configure `PORT` as required by the host, `PUBLIC_BASE_URL` as the service's public HTTPS origin, and `DATABASE_PATH` to a directory on a mounted persistent disk. Ensure the host routes requests for `/:shortCode` to Express and preserves that disk across restarts.

SQLite is designed here for one application instance with a persistent writable disk. Do not run multiple replicas against a local SQLite file or use ephemeral filesystem storage: either can lose data or undermine write reliability. For horizontal scaling, set `DATABASE_URL` to a managed PostgreSQL database with unique constraints and atomic increments.

The frontend and redirect routes are served by the same Express origin in production. If you choose a separate static frontend host, keep `PUBLIC_BASE_URL` pointed at the Express service that handles redirects and configure the frontend API origin/proxy accordingly.

### Deploy the complete application to Vercel

Vercel serves the built React app and runs the Express API as a serverless function. The Vercel function uses PostgreSQL because serverless filesystem storage is temporary; locally, the API uses PostgreSQL when `DATABASE_URL` is set and otherwise falls back to SQLite.

1. Create a Vercel project from this repository, using the repository root as the project root.
2. Create or connect a managed PostgreSQL database (Neon is supported) and copy its pooled connection string.
3. Add `DATABASE_URL` in the Vercel project's Environment Variables for the environments you will deploy. The serverless function creates the `links` table and unique index on first initialization.
4. Optionally add `PUBLIC_BASE_URL` to set the exact public short-link origin. Otherwise Vercel's deployment URL is used.
5. Use `npm run build` as the build command and `client/dist` as the output directory (configured in `vercel.json`), then deploy.

Short links rewrite to the serverless redirect handler, and the API and frontend share the same origin. Do not configure `DATABASE_PATH` for Vercel: SQLite is for local development only. A deployment without `DATABASE_URL` will return a startup error from its API function.

## Walkthrough and reflection

The browser performs immediate feedback checks, while the API independently parses and restricts destination protocols. The backend validates custom codes, normalizes them to lowercase, and uses a case-insensitive unique database index to reject duplicates safely, including concurrent claims. When no code is supplied, the backend generates a 72-bit URL-safe random code and retries collisions. The `is_custom` field distinguishes chosen codes; schema migrations default legacy records to `false` without changing their codes or click counts. A redirect atomically updates the matching row's `click_count` and returns the stored destination.

Local development defaults to SQLite but uses PostgreSQL when `DATABASE_URL` is set. Vercel requires a managed PostgreSQL `DATABASE_URL` because serverless filesystem storage is temporary. The Vercel deployment instructions above describe the required database configuration. A future improvement would be additional operational protections such as rate limiting.
