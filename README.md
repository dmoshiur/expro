# Expro Group — Corporate Website

A full-stack corporate website for Expro Group: a React 19 front end, an Express 5
API, Turso/libSQL persistence, and Resend-powered transactional email with an
admin panel for content, users, settings and analytics.

---

## Quick start

```bash
npm install
cp .env.example .env      # then fill in the values
npm run dev               # Vite on :3000 (proxies /api) + API on :5000
```

Production:

```bash
npm run build             # -> dist/
npm start                 # Express serves the API *and* dist/ on one port
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server + API server together |
| `npm run build` | Production build to `dist/` |
| `npm start` | Serve API + built client |
| `npm run typecheck` | TypeScript, no emit |
| `npm test` | Resend email integration + contact API end-to-end |
| `npm run test:email` | Resend API integration tests with a mocked API |
| `npm run test:api` | `POST /api/messages` → Resend, end to end |
| `npm run test:render` | Renders every route in jsdom (**needs the server running**) |

---

## Resend email delivery

Transactional email (contact-form notifications and confirmations, OTPs, admin invitations and password-reset messages) is sent through the Resend API. SMTP host/port configuration is not used. Configure a Resend API key and a sender address on a domain verified in Resend, either in **Admin → Settings → Resend email delivery** or via the server-only environment variables:

| Variable | Purpose |
| --- | --- |
| `RESEND_API_KEY` | Resend API key; never expose it to browser code |
| `RESEND_FROM_EMAIL` | Sender address on a verified sending domain |
| `RESEND_FROM_NAME` | Optional friendly sender name |
| `RESEND_REPLY_TO` | Optional reply-to address |

The admin panel encrypts the saved API key at rest, masks it in responses, and offers a test-email action. Feature switches separately control contact notices, OTP, password-reset, and welcome messages. `JWT_SECRET` must remain unchanged because it derives the encryption key for stored email credentials.

`POST /api/messages` stores each submission first, then reports actual delivery results. If Resend is disabled or unavailable, the endpoint continues to retain the message and reports that delivery was skipped or failed.

## Tests

The mail tests mock Resend's HTTPS API rather than requiring provider credentials or making external requests. They cover sender/reply-to payloads, API-key encryption, error handling, contact-notification fan-out, visitor confirmation and the contact API behavior.

## Environment

See `.env.example`. The important ones:

| Variable | Purpose |
| --- | --- |
| `PORT` | API port (default 5000) |
| `NODE_ENV` | `production` enables CSP + strict mail errors |
| `APP_URL` | Public origin, used for CORS and links in emails |
| `JWT_SECRET` | Session signing and encryption key for stored Resend API credentials |
| `RESEND_*` | Resend API key and verified sender identity |
| `CLOUDINARY_*` | Optional image hosting; falls back to local `uploads/` |
| `EXPRO_DATA_FILE` | Override the data file (used by tests) |

> **Careful with `JWT_SECRET`.** It also derives the key that decrypts the stored
> Resend API key. Keep it unchanged on an existing deployment or re-enter the API key in Settings.

## Project layout

```
server/
  app.js              Express app, security middleware, static serving
  config/             env, defaults, permissions, upload
  controllers/        HTTP handlers
  middleware/         auth, validation, rate limits, errors
  routes/             route table
  services/           mail, settings, auth, crypto, cloudinary, logging
  database/           Turso/libSQL adapter, schema migration and JSON import
pages/                public site + about sub-pages
pages/admin/          admin panel
components/           header, footer, preloader, shared UI primitives
tests/                Resend email, API and render suites
data.json             legacy migration source and recovery backup
```

## Turso database setup and JSON migration

Production persistence uses Turso/libSQL through `@libsql/client`. Configure these **server-only** environment values before starting the server:

```dotenv
TURSO_DATABASE_URL=libsql://<database>-<organization>.turso.io
TURSO_AUTH_TOKEN=<Turso auth token>
```

Create the database and token in the Turso dashboard or with the Turso CLI. Do not add a `VITE_` prefix, commit a token, or expose these values to client code. The database identity needs permission to create tables and indexes during the first startup. Retain the existing `JWT_SECRET` value from the current deployment: the same key decrypts stored Resend credentials, so rotating it can make the existing API key unreadable.

Install dependencies and run the explicit migration before switching production traffic:

```bash
npm install
npm run migrate:database
```

The migration creates the relational schema and indexes, then imports the root `data.json` into Turso exactly once. It creates a timestamped `data.json.backup-*` copy before importing, validates collection counts, and leaves both the source and its backup in place. The backup filename is Git-ignored intentionally; keep a separate secured copy as part of the deployment backup process. If migration validation fails, startup fails closed and the original data is not deleted. Investigate the reported table/count issue before retrying. The app also performs this initialization on startup for deployments that do not run the explicit command first.

After successful migration, start the service with `npm start`. `npm run dev` remains the local client/server workflow. `EXPRO_DATA_FILE` is reserved for isolated legacy API tests; it is not a production persistence option. Legacy SMTP settings are excluded from active email delivery; the original `data.json` backup remains available for rollback. Resend API credentials are encrypted with the existing key; no encryption-key rotation is performed.

Company website URLs are intentionally blank unless supplied by an administrator. Company logos can be stored in the configured Cloudinary account; without Cloudinary credentials, validated uploads are normalized to WebP and stored in the existing `uploads/` directory.

See `.env.example` for Resend, Cloudinary, JWT, and Turso configuration keys.
