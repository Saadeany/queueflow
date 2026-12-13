import crypto from "node:crypto";
import pg from "pg";

/**
 * The account tests need a token whose plain value they know, but the app only stores hashes (and emails the plain
 * token). So they insert a known invitation / reset token straight into the same database the server uses.
 */
export const sha256 = (t: string) => crypto.createHash("sha256").update(t).digest("hex");
export const newToken = () => crypto.randomBytes(32).toString("base64url");

async function withDb<T>(fn: (c: pg.Client) => Promise<T>): Promise<T> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL must be set (the same database the server uses) for the account e2e tests.");
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  try {
    return await fn(c);
  } finally {
    await c.end();
  }
}

export async function addInvitation(email: string): Promise<string> {
  const token = newToken();
  await withDb((c) =>
    c.query(
      "insert into invitations (tenant_id, user_id, token_hash, expires_at) select tenant_id, id, $2, now() + interval '7 days' from users where lower(email) = lower($1)",
      [email, sha256(token)],
    ),
  );
  return token;
}

export async function addPasswordReset(email: string): Promise<string> {
  const token = newToken();
  await withDb((c) =>
    c.query("insert into password_resets (user_id, token_hash, expires_at) select id, $2, now() + interval '30 minutes' from users where lower(email) = lower($1)", [email, sha256(token)]),
  );
  return token;
}
