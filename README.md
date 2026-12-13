# QueueFlow

QueueFlow is a multi-tenant SaaS platform for coffee shops, cafés, restaurants, and fast-food businesses.
Cashiers enter the POS order number, a customer-facing display shows a QR code, and the customer follows
their order on a tracking page and gets a push notification when it is ready.

**Stack:** Next.js 16 (App Router), React 19, Tailwind 4, PostgreSQL (Kysely + SQL migrations), Redis, TanStack Query,
Vitest + Playwright, Docker.

## Run locally (development)

Prerequisites: Node.js 22+, PostgreSQL 16+. Redis is optional in development (an in-memory rate limiter is used without it).

```bash
npm install
cp .env.example .env          # PowerShell: Copy-Item .env.example .env   (then set SESSION_SECRET: 32+ chars)
npm run db:migrate            # creates all tables
npm run dev                   # http://localhost:3000
```

Quick local services with Docker (optional). The dev override publishes Postgres on `127.0.0.1:5433` (so it does not
clash with a local Postgres on 5432), creates an extra `queueflow_test` database for the integration tests, and
publishes Redis on 6379:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d db redis
```

Matching `.env` values:

```dotenv
POSTGRES_PASSWORD=queueflow
DATABASE_URL=postgresql://queueflow:queueflow@127.0.0.1:5433/queueflow
TEST_DATABASE_URL=postgresql://queueflow:queueflow@127.0.0.1:5433/queueflow_test
# REDIS_URL=redis://127.0.0.1:6379   (uncomment if you started Redis)
```

If the Postgres volume already existed before the test database was added to the init script, create it once:
`docker compose exec db psql -U queueflow -d queueflow -c "CREATE DATABASE queueflow_test;"`

With `ENABLE_DEMO=true` (the default in `.env.example`) the first request seeds demo data and the login page shows
demo accounts (password `queueflow-demo`). With `ENABLE_DEMO=false` the database stays empty and no demo routes exist.

## Run with Docker (production-like)

```bash
cp .env.example .env     # set SESSION_SECRET (32+ chars). DATABASE_URL/REDIS_URL are provided by compose.
docker compose up --build -d
docker compose logs -f app
```

The stack is Postgres + Redis + a one-shot `migrate` service + the app on http://localhost:3000.
A fresh database has no users: to try it, set `ENABLE_DEMO=true` and `ALLOW_DEMO_IN_PRODUCTION=true` in `.env`
(demo only!), or create a real admin with `docker compose run --rm ... scripts/create-admin.mjs` (see above). Production also needs
`APP_URL` and SMTP settings (or `EMAIL_TRANSPORT=log`).

Stop with `docker compose down` (add `-v` to also delete the database volume).

## Email

Invitations and password resets are emailed over SMTP (see the Email block in `.env.example`). Any provider works; free
tiers: Brevo, Resend, or a Gmail app password. Without `SMTP_HOST` (development) emails are only **logged**: look for
the `---- email not delivered (log transport) ----` block in the server output and copy the `link:` line. Production refuses to start without SMTP
settings unless `EMAIL_TRANSPORT=log` is set explicitly (staging only; links then appear in the logs).

## Create the first super admin

A database without demo data has no users. Create the platform admin with:

```bash
npm run admin:create -- --email you@example.com --name "Your Name"      # prompts for a password (hidden)
npm run admin:create -- --email you@example.com --reset                  # forgot it? set a new one
```

Docker: `docker compose run --rm -e ADMIN_PASSWORD='Str0ng-passw0rd!' migrate node scripts/create-admin.mjs --email you@example.com`

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check |
| `npm run db:migrate` / `db:status` | Apply / list SQL migrations |
| `npm run admin:create` | Create / reset a platform super admin |
| `npm run test:unit` | Unit tests (no database needed) |
| `npm run test:integration` | Integration tests against a real Postgres (`TEST_DATABASE_URL`) |
| `npm run test:e2e` | Playwright end-to-end + security tests |
| `npm run check` | lint + typecheck + unit tests |

## Testing

- **Unit** (`tests/unit`): config validation, SSRF guard, rate limiter, CSV/format helpers.
- **Integration** (`tests/integration`): order rules and DB constraints on real Postgres. Set `TEST_DATABASE_URL` in `.env`
  (loaded automatically) to a database whose name contains `test`; it is **wiped** at the start of each run. The suite
  is reported as "skipped" when the variable is not set.
- **E2E** (`e2e`): the real app over HTTP: order lifecycle, race on duplicate orders, authorization, security headers,
  CSP, CSRF/Origin, login rate limiting. First time: `npx playwright install chromium`. Needs a migrated database. `npm run test:e2e` builds the app and starts the **production** server (`npm run start`, port 3000, or another port via `PORT`, e.g. `$env:PORT=3100` in PowerShell) with demo data enabled for the run, so stop your own dev server first. `E2E_DEV=1` uses `next dev` instead; `E2E_REUSE=1` reuses a server you started yourself (it must run with `ENABLE_DEMO=true`).

Login is rate limited to 8 attempts per email per 15 minutes; the E2E suite logs in a handful of times per run, so
avoid re-running it more than a few times in 15 minutes against the same in-memory server (restart it to reset).

## CI

`.github/workflows/ci.yml` runs on every push/PR: lint, typecheck, unit tests, integration tests (Postgres service),
E2E (Postgres + Redis, production build), `npm audit` (high+), and a Docker image build.

## Database migrations

Add `migrations/NNNN_description.sql` (next number, plain SQL). Never edit an applied migration; the runner checksums
them. Update `src/db/types.ts` to match.

## Configuration

See `.env.example` for every variable. Production requires a real `SESSION_SECRET` and `DATABASE_URL`; the server refuses
to start otherwise. Behind a reverse proxy set `TRUST_PROXY=true`. Health endpoints: `/api/health` (liveness + DB) and
`/api/ready` (readiness: DB required, Redis optional). Logs are JSON lines (`LOG_LEVEL`). More in `docs/OPERATIONS.md`.

## Security notes

- Nonce-based Content-Security-Policy, HSTS, frame-ancestors, nosniff, Permissions-Policy.
- Origin check on all mutating API routes in addition to `SameSite=Lax` cookies.
- Rate limiting on login, tracking, display polling and push subscription (Redis, in-memory fallback).
- Push subscription endpoints must be HTTPS URLs on known push-service hosts.
