# M3 fixes: how to apply

1. DELETE `vitest.config.ts` (replaced by `vitest.config.mts`, which silences a Vite warning).
2. Unzip over your repo root (same paths, overwrite).
3. `npm install`  (nodemailer 7 -> 10.6.4, @types/nodemailer -> 8, vitest 3 -> 5.1.2; commit the new package-lock.json)
4. Stop any `npm run dev` that is still running: the e2e run now starts the production server on port 3000
   (or run the tests on another port: `$env:PORT=3100` in PowerShell).
5. Run, in this order:

       npm audit                 # expect: found 0 vulnerabilities
       npm run lint ; npm run typecheck
       npm run test:unit         # expect 49 passed
       npm run test:integration  # expect 19 passed
       npm run test:e2e          # builds, starts `next start`, expect 27 passed

If a browser test still fails, send me `test-results\<failing test folder>\error-context.md` plus the first 40 lines of the failure.
