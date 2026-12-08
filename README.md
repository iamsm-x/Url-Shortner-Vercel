# SHRINKR

**Turn long URLs into short, shareable links.**

SHRINKR is a full-stack URL shortener that converts long HTTP(S) URLs into compact, shareable links. It provides automatic short-code generation, custom aliases, click tracking, and a responsive interface with light and dark themes.

The application uses React for the frontend, Express.js for the backend API, and SQLite or PostgreSQL for persistent link storage.

## Live Demo

**[https://url-shortner-vercel-blue.vercel.app/](https://url-shortner-vercel-blue.vercel.app/)**

## Features

- **URL Shortening:** Convert long URLs into short, shareable links.
- **Custom Short Codes:** Create personalized aliases for shortened URLs.
- **Automatic Code Generation:** Generate cryptographically random short codes when no custom code is provided.
- **Click Tracking:** Track the number of successful redirects for each short link.
- **Link Management:** View and retrieve previously created links.
- **URL Validation:** Accept only valid HTTP and HTTPS destinations.
- **Duplicate Prevention:** Enforce case-insensitive uniqueness for short codes.
- **Responsive Design:** Interface adapts to desktop and mobile screens.
- **Theme Switching:** Persistent light and dark theme preferences.
- **Database Flexibility:** SQLite for local development and PostgreSQL for production deployments.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, JavaScript, HTML, CSS |
| Backend | Node.js, Express.js |
| Database | SQLite, PostgreSQL |
| Database Libraries | better-sqlite3, pg |
| Build Tool | Vite |
| Deployment | Vercel |
| Database Hosting | Neon PostgreSQL |
| Version Control | Git, GitHub |

## Project Structure

```text
SHRINKR/
├── api/
│   └── [...path].js
├── client/
│   ├── src/
│   ├── public/
│   └── package.json
├── server/
│   ├── src/
│   │   ├── config/
│   │   │   ├── database.js
│   │   │   └── postgres.js
│   │   ├── app.js
│   │   └── server.js
│   └── package.json
├── .env.example
├── .gitignore
├── package.json
├── vercel.json
└── README.md
```

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- Git

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/iamsm-x/Url-Shortner-Vercel.git
cd Url-Shortner-Vercel
```

### 2. Install dependencies

```bash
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

Open the frontend:

[http://localhost:5173](http://localhost:5173)

The Vite development server proxies API requests to the Express backend. The backend uses port `5001` by default.

### 5. Run a production-style local build

Build the frontend:

```bash
npm run build
```

Start the backend:

```bash
npm start
```

Open:

[http://localhost:5001](http://localhost:5001)

The Express application serves the built React frontend and handles API requests and short-link redirects.

## Environment Configuration

| Variable | Default | Description |
|---|---|---|
| `PORT` | `5001` | Express server listening port |
| `PUBLIC_BASE_URL` | `http://localhost:<PORT>` | Public origin used to generate short URLs |
| `DATABASE_PATH` | `server/data/shrinkr.sqlite` | SQLite database file location |
| `DATABASE_URL` | Not set | Optional PostgreSQL connection string |

### Database Selection

SHRINKR automatically selects its database based on environment configuration:

- If `DATABASE_URL` is configured, PostgreSQL is used.
- If `DATABASE_URL` is not configured, SQLite is used.

For local development, SQLite is the default.

For Vercel production deployments, configure PostgreSQL through Neon because serverless filesystem storage is not suitable for persistent SQLite database files.

## API Documentation

The Express API provides the following endpoints.

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/links` | Create a shortened URL |
| `GET` | `/api/links` | Retrieve all stored links |
| `GET` | `/api/links/:shortCode` | Retrieve link metadata |
| `GET` | `/api/redirect/:shortCode` | Resolve a short code through the redirect handler |
| `GET` | `/:shortCode` | Redirect to the original URL |
| `GET` | `/api/health` | Check API health |

### 1. Create a Short Link

**Endpoint:** `POST /api/links`

Request body:

```json
{
  "originalUrl": "https://example.com/some/long/url"
}
```

The backend automatically generates a short code.

To create a custom short code:

```json
{
  "originalUrl": "https://example.com/some/long/url",
  "customCode": "my-example"
}
```

Example response:

```json
{
  "success": true,
  "shortCode": "my-example",
  "shortUrl": "https://your-domain.example/my-example",
  "originalUrl": "https://example.com/some/long/url",
  "clickCount": 0,
  "createdAt": "2026-12-04T10:00:00.000Z",
  "isCustom": true
}
```

### 2. Retrieve All Links

**Endpoint:** `GET /api/links`

Returns the stored shortened links, including their original URLs, short codes, click counts, creation timestamps, and custom-code status.

### 3. Retrieve Link Metadata

**Endpoint:** `GET /api/links/:shortCode`

Returns the information associated with a specific short code.

### 4. Redirect to Original URL

**Endpoint:** `GET /:shortCode`

Resolves the short code, increments its click count, and redirects the user to the stored original URL.

### 5. Health Check

**Endpoint:** `GET /api/health`

Returns the API health status.

## Short Code Validation

Custom short codes follow these rules:

- Must contain between 3 and 30 characters.
- Only letters, numbers, hyphens, and underscores are allowed.
- Codes are trimmed and normalized to lowercase.
- Reserved codes cannot be used.

Reserved codes include:

```text
api
admin
dashboard
login
register
settings
health
```

### Error Handling

| Status Code | Error | Description |
|---|---|---|
| `400` | `INVALID_SHORT_CODE` | Custom code does not meet validation rules |
| `409` | `SHORT_CODE_TAKEN` | Requested short code already exists |
| `404` | Not Found | Requested short code does not exist |

### Code Generation and Uniqueness

When a custom code is not provided, SHRINKR generates a cryptographically random, URL-safe code with 72 bits of randomness and retries if a collision occurs.

The database enforces uniqueness using:

- An exact-code unique constraint.
- A case-insensitive unique index on `LOWER(short_code)`.

These constraints prevent duplicate codes, including case-variant duplicates and concurrent claims.

## Database Design

The application stores shortened URLs in a `links` table.

The table maintains information such as:

- Original URL
- Short code
- Click count
- Creation timestamp
- Custom-code indicator (`is_custom`)

The `is_custom` field distinguishes user-selected codes from automatically generated codes.

It uses an integer representation (`0` or `1`) in SQLite and a Boolean representation in PostgreSQL. Existing records default to `false` when the schema is migrated.

### SQLite

SQLite is the default database for local development.

Database location:

```text
server/data/shrinkr.sqlite
```

The application creates the database directory and initializes the schema automatically.

### PostgreSQL

PostgreSQL is used when `DATABASE_URL` is configured.

Neon PostgreSQL is supported and can be used for production deployments.

For production, use a managed PostgreSQL database with appropriate connection settings and database access controls.

## Deployment

### Deploying to Vercel

SHRINKR supports deployment to Vercel using a React frontend and a serverless Express API.

The deployment uses:

- Vercel for hosting the frontend and API.
- Neon PostgreSQL for persistent database storage.
- `vercel.json` for build configuration and short-link routing.

#### Step 1: Push the repository to GitHub

Ensure your latest project changes are committed and pushed to the connected GitHub repository.

#### Step 2: Import the project into Vercel

1. Open [Vercel](https://vercel.com/).
2. Select **Add New Project**.
3. Import the SHRINKR GitHub repository.
4. Set the project root to the repository root.

#### Step 3: Configure the database

1. Create a PostgreSQL project in [Neon](https://neon.tech/).
2. Select the production branch and database.
3. Copy the pooled PostgreSQL connection string.
4. Keep the connection string private.

#### Step 4: Configure Vercel environment variables

Open:

**Vercel → Project → Settings → Environment Variables**

Add:

| Variable | Value |
|---|---|
| `DATABASE_URL` | Neon pooled PostgreSQL connection string |
| `PUBLIC_BASE_URL` | Your production Vercel URL (optional) |

Ensure `DATABASE_URL` is enabled for the Production environment. Add it to Preview or Development as needed.

Do not configure `DATABASE_PATH` for Vercel production.

#### Step 5: Configure the build

Use the following settings:

| Setting | Value |
|---|---|
| Framework Preset | Other |
| Root Directory | Repository root |
| Build Command | `npm run build` |
| Output Directory | `client/dist` |
| Install Command | `npm install` |

The repository's `vercel.json` provides the build and routing configuration.

#### Step 6: Deploy

Click **Deploy** in Vercel.

After deployment, verify:

- The React application loads.
- The API health endpoint responds.
- A new short link can be created.
- Custom short codes work.
- Opening a short URL redirects correctly.
- Click counts are updated.

**Important:** Vercel environment-variable changes apply to new deployments. Redeploy after changing database credentials or environment variables.

### Production Database Considerations

Vercel serverless deployments use temporary filesystem storage. SQLite should therefore not be used as the production database for this deployment.

Use Neon PostgreSQL through `DATABASE_URL` for persistent production data.

For local development, SQLite remains available as the default database.

## Verification and Testing

Run the backend test suite:

```bash
npm test
```

Build the frontend:

```bash
npm run build
```

The API tests cover:

- Automatic short-link creation.
- Custom short-code creation.
- Code normalization and validation.
- Duplicate and concurrent code claims.
- Legacy SQLite schema migration.
- Redirect behavior.
- Click-count updates.
- Not-found responses.

## Security and Reliability

SHRINKR implements several safeguards:

- Only HTTP and HTTPS destination URLs are accepted.
- Redirect destinations are retrieved from stored database records, not request parameters.
- Custom short codes are validated and normalized.
- Unique database constraints prevent duplicate code assignments.
- Cryptographically secure random generation is used for automatic codes.
- Database credentials are managed through environment variables.

For a production deployment:

- Keep database credentials out of source control.
- Use HTTPS for public links.
- Restrict database access appropriately.
- Monitor application and database errors.
- Consider rate limiting to reduce automated abuse.

## Future Improvements

Potential improvements include:

- Rate limiting and abuse prevention.
- QR code generation for shortened URLs.
- Link expiration and deletion.
- Password-protected short links.
- Advanced analytics and click statistics.
- Geographic and device-based analytics.
- User authentication and personal link dashboards.

## License

This project is available for personal and educational use. Add a dedicated `LICENSE` file if you intend to distribute it under a specific open-source license.

---

**Built with React, Node.js, Express, and PostgreSQL.**

**Live Application:** [https://url-shortner-vercel-blue.vercel.app/](https://url-shortner-vercel-blue.vercel.app/)
