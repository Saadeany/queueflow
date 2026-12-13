# M2 fixes: how to apply

1. Unzip over your repo root (same paths, overwrite).
2. Compose: either keep your own `ports: 127.0.0.1:5433:5432` edit, or switch to the new dev override:
   `docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d db redis`
3. Your Postgres volume already exists, so create the test database once:
   `docker compose exec db psql -U queueflow -d queueflow -c "CREATE DATABASE queueflow_test;"`
4. Run, in this order:
   npm run test:unit
   npm run build              # the 4 instrumentation warnings should be gone
   npm run test:integration   # should now run 7 tests instead of skipping them
   npm run test:e2e           # expect 20 passed
5. Run `npm audit` and send me the full output (see the chat message about the 3 vulnerabilities).
