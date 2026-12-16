# Expro Group — Corporate Website

A clean, image-free corporate website built with React, Vite and a small Express service. Site content is authored in source code. There is no database, local JSON data store, content admin, user account system, analytics store or image-upload service.

## Run locally

```bash
npm install
cp .env.example .env
npm run dev
```

Vite runs on port 3000 and proxies `/api` requests to the Express service on port 5000. Build and run the production service with:

```bash
npm run build
npm start
```

The Express service serves `dist/`, provides runtime maintenance configuration, and can deliver the contact form directly through Resend. Contact messages are not persisted.

## Content updates

The public site has no Admin panel or database. Company profiles and other content are intentionally empty until added to `services/siteContent.ts` as reviewed source content. Changes are made through the normal code review and deployment process.

## Maintenance mode

Set `SITE_MAINTENANCE_MODE=true` in the hosting service’s environment variables. Visitors will receive a simple, branded maintenance page with support contact information. Set it back to `false` to restore the website. `SITE_MAINTENANCE_MESSAGE` customizes the notice. This is an environment-level switch, not an Admin setting, because the site has no persistent backend/admin system.

## Contact email (optional)

Configure these server-side environment variables to enable direct contact-form delivery:

- `RESEND_API_KEY` — secret Resend API key.
- `RESEND_FROM_EMAIL` — sender on a domain verified with Resend.
- `RESEND_FROM_NAME` — optional sender display name.
- `CONTACT_TO_EMAIL` — destination mailbox.
- `SUPPORT_EMAIL` — address displayed on the site.

Without these, the form reports that direct email is unavailable and displays the support address. Messages are never saved to disk or a database.

## Validation

- `npm test` runs API tests with a mocked Resend endpoint.
- `npm run typecheck` runs TypeScript validation.
- `npm run build` creates the production site.
- `npm run test:layout` checks the image-free/static-site constraints and layout guardrails.
