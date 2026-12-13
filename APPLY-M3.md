# M3: account lifecycle and email. How to apply

1. Unzip over your repo root (same paths, overwrite). Nothing needs deleting.
2. `npm install`   (adds nodemailer + @types/nodemailer; commit the updated package-lock.json)
3. `npm run db:migrate`   (applies 0002_account_lifecycle.sql: invitations, password_resets, users.session_version)
4. Development needs no new settings: with SMTP_HOST empty, emails are only LOGGED. Look for
   `email (log transport, not delivered)` in the `npm run dev` output and copy the link from it.
5. Verify, in this order:
       npm run lint
       npm run typecheck
       npm run test:unit            # expect 46 passed
       npm run test:integration     # expect 19 passed (needs TEST_DATABASE_URL)
       npm run build
       npm run test:e2e             # expect 27 passed
6. Try it by hand:
   - Sign in as owner@dailygrind.example, Team > Invite employee. Copy the link from the server log, open it in a private
     window, choose a password: you land on /work.
   - Sign in page > Forgot password > submit your email > copy the link from the log > set a new password.
   - Avatar menu > Change password. Other signed-in devices are signed out.
7. Real email later: set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM (see .env.example; Brevo/Resend free tiers work).
8. Create a real super admin (no demo data needed):
       npm run admin:create -- --email you@example.com --name "saadany"

## Things that changed on purpose
- Production now REQUIRES APP_URL and SMTP settings (or EMAIL_TRANSPORT=log). docker-compose passes these through; to try the
  Docker stack with demo data set ENABLE_DEMO=true, ALLOW_DEMO_IN_PRODUCTION=true and EMAIL_TRANSPORT=log in .env.
- The employee "Invite" flow is real now. The platform-admin invitation/onboarding screens (owner invitations) are still mock
  until the tenants/licenses milestone.
- "Preview" wording and the fake "demo reset link" are gone from the forgot/reset password pages.
- Passwords: minimum 10 characters, one uppercase letter, one number, maximum 200 (server and forms share src/lib/password.ts).
- Password change/reset signs out all other sessions. Sessions created before this update keep working until then.

## Known limits
- No terms/privacy checkbox on the invitation page (no such documents exist yet).
- vitest 3.2.7 has 3 audit findings that only affect the test runner (npm audit --omit=dev is clean). To clear them later:
  `npm install -D vitest@latest` and re-run the unit and integration tests.
