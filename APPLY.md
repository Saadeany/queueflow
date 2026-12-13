# Applying the M2 change set

Prerequisite: M1 is already applied (it is, per your output).

1. Unzip over your repo root, overwriting files at the same paths.
2. Files that M2 REPLACES from M1: next.config.ts, package.json, README.md, .env.example, scripts/migrate.mjs,
   eslint.config.mjs, src/instrumentation.ts, src/lib/format.ts, and the server files
   (src/lib/server/{env,http,redis,push}.ts, src/db/index.ts). Nothing needs deleting.
3. In your own `.env`: REDIS_URL can stay if Redis runs, otherwise comment it out to silence the connection errors.
4. Run:

   npm install
   npm run lint            # expect 0 errors (3 warnings remain, see notes)
   npm run typecheck
   npm run test:unit
   npm run build

5. Optional, needs services:
   - Integration: create an empty database named queueflow_test, set TEST_DATABASE_URL in .env, `npm run test:integration`
   - E2E: `npx playwright install chromium` then `npm run test:e2e`
   - Docker: `docker compose up --build -d`
6. Commit package-lock.json (it changes: vitest and @playwright/test were added).
