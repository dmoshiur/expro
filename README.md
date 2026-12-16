# Expro Group — Corporate Website

A production corporate website with a React/Vite frontend, Express API, protected Admin panel, Resend email delivery, Cloudinary media support, and Turso/libSQL persistence. The local JSON database has been removed: runtime application data is stored in Turso only.

## Quick start

```bash
npm install
cp .env.example .env
# Configure TURSO_DATABASE_URL, TURSO_AUTH_TOKEN and JWT_SECRET
npm run dev
```

Vite runs on port 3000 and proxies API requests to Express on port 5000. A reachable Turso database is required in development and production; the app does not fall back to a local file database.

Production:

```bash
npm run build
npm start
```

Express serves the built client and API from one port.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Vite client + Express API |
| `npm run build` | Build the production client |
| `npm start` | Run the production API/static server |
| `npm run migrate:database` | Create/verify the Turso schema and required seed records |
| `npm run typecheck` | TypeScript validation |
| `npm test` | Mocked Resend integration checks and local-database guard |
| `npm run test:email` | Mocked Resend SDK tests |
| `npm run test:render` | Render-route checks; requires a running service with a test Turso database |
| `npm run test:layout` | Layout and no-preloader static checks |

## Production database: Turso

Turso/libSQL is the only persistence backend. Set these **server-only** values in Render or your host:

```dotenv
TURSO_DATABASE_URL=libsql://<database>-<organization>.turso.io
TURSO_AUTH_TOKEN=<Turso auth token>
```

The service creates the relational schema and indexes on first startup. It never imports `data.json`, writes a local JSON database, or accepts `EXPRO_DATA_FILE`. Existing Turso records are not erased by this change. Keep Turso secrets out of client code and version control.

The production database remains responsible for Admin accounts and saved companies, products, content, settings, messages, visits, and audit records. Use Admin → Companies to manage the group portfolio.

## Admin, global settings and maintenance

The Admin panel and its management features are restored. The existing site-offline control in Admin → Settings switches visitors to the branded maintenance page while leaving Admin access available. The full-screen loading screen has been removed; a runtime configuration script reads current site settings before the client mounts so maintenance mode does not flash the public site first.

## Resend email

Configure a verified sender and API key in Admin → Settings → Resend email delivery, or provide server-side variables:

- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`
- `RESEND_FROM_NAME` (optional)
- `RESEND_REPLY_TO` (optional)

Saved API keys are encrypted using the existing `JWT_SECRET`. Keep that secret stable for deployments with an existing saved key. Contact submissions are saved to Turso and email delivery is reported separately.

## Banners, logo and chairman portrait

The public banners, logo and chairman portrait are restored. Admin image uploads are supported. Configure Cloudinary for production media storage; without Cloudinary, the existing validated local `uploads/` fallback is used. This media fallback is separate from the removed local JSON database.

See `.env.example` for server-side environment settings. Never prefix database or provider secrets with `VITE_`.
