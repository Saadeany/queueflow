# Operations guide

## Deploy (Docker)

1. Provision a host with Docker, and put a TLS-terminating reverse proxy in front (Caddy, nginx, Traefik, a cloud LB).
2. Create `.env` next to `docker-compose.yml` with at least:
   `SESSION_SECRET` (32+ chars, `openssl rand -base64 48`), a strong `POSTGRES_PASSWORD`, `APP_URL=https://your.domain`,
   `TRUST_PROXY=true` (only if the proxy sets `X-Forwarded-*` and the app port is not publicly reachable).
   Leave `ENABLE_DEMO` unset/false.
3. `docker compose up --build -d`. The `migrate` service applies pending migrations before the app starts.
4. Verify: `curl -s https://your.domain/api/ready` returns `{"ok":true,...}`.

Bind the app port to localhost (`127.0.0.1:3000:3000`) when a reverse proxy runs on the same host.

## Backups

Daily logical backup (keep at least 7 daily + 4 weekly copies, stored off the host):

```bash
docker compose exec -T db pg_dump -U queueflow -d queueflow -Fc > queueflow-$(date +%F).dump
```

PowerShell equivalent:

```powershell
docker compose exec -T db pg_dump -U queueflow -d queueflow -Fc | Set-Content -AsByteStream "queueflow-$(Get-Date -Format yyyy-MM-dd).dump"
```

Test restores regularly; an untested backup is not a backup.

## Restore

```bash
docker compose stop app
docker compose exec -T db psql -U queueflow -d postgres -c "DROP DATABASE IF EXISTS queueflow_restore;" -c "CREATE DATABASE queueflow_restore;"
docker compose exec -T db pg_restore -U queueflow -d queueflow_restore --no-owner < queueflow-YYYY-MM-DD.dump
# verify, then swap names (or restore straight into `queueflow` after dropping it) and start the app again
docker compose start app
```

## Rollback

- **Application:** tag every release image (`queueflow:1.4.0`) and keep the previous one. Roll back by pointing compose
  at the previous tag and running `docker compose up -d`.
- **Database:** migrations are forward-only. Write each migration to be backward compatible with the previous release
  (add columns/tables first, remove in a later release) so an application rollback never needs a schema rollback.
  For a destructive mistake, restore from the latest backup.

## Monitoring

- Liveness: `GET /api/health` (used by the Docker healthcheck). Readiness: `GET /api/ready` (503 when the DB is down).
- Logs: JSON lines on stdout/stderr (`docker compose logs app`). Every mutation and every 4xx/5xx is logged with a
  `requestId`; 500 responses return that id in the `x-request-id` header and error body so users can quote it.
- Suggested alerts: readiness failing for > 2 min, 5xx rate spike, disk usage on the database volume > 80%.
- Error tracking (Sentry or similar) is not wired up yet.

## Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| App exits at start with "Invalid environment configuration" | A required variable is missing/placeholder; the message lists which. |
| Everyone gets logged out after a deploy | `SESSION_SECRET` changed. Keep it stable. |
| Login returns 429 | Rate limit (8 attempts / 15 min per email). Wait for `Retry-After`. |
| `redis error (rate limiting falls back to in-memory)` in logs | Redis unreachable. The app keeps working; limits become per-instance. |
| Customers' notifications fail | Push endpoint host not in the allowlist: add it to `PUSH_ENDPOINT_ALLOWLIST`. |
| Login works but cookie is dropped over plain HTTP | Secure cookies in production; use HTTPS or `COOKIE_SECURE=false` for local tests only. |

## Email, accounts and passwords

- Set `APP_URL` (https URL of the app) and `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS`/`EMAIL_FROM` in `.env`. Links in invitation and
  reset emails use `APP_URL` only, never request headers.
- Use a sender address on a domain you control and configure SPF/DKIM with your email provider, otherwise messages land in spam.
- If an invitation email fails, the owner is told and can press **Resend invitation** (rate limited to 10/hour per person).
- Invitation links work 7 days, reset links 30 minutes; both are single-use and stored only as hashes.
- Changing or resetting a password signs the user out on every other device (the session version in the cookie no longer matches).
- Lost admin access: `docker compose run --rm -e ADMIN_PASSWORD='...' migrate node scripts/create-admin.mjs --email admin@example.com --reset`.
- An invited employee cannot use Forgot password until they have activated; use Resend invitation for them.
