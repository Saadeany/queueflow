import { sql } from "kysely";
import { db } from "@/db";
import { DEFAULT_SETTINGS, type Role } from "@/lib/types";
import { appUrl } from "./env";
import { hashPassword, hashToken, randomToken, verifyPassword } from "./auth";
import { sendEmail } from "./email";
import { inviteEmail, resetEmail } from "./email-templates";
import { HttpError } from "./http";
import { log } from "./log";

export const INVITE_TTL_DAYS = 7;
export const RESET_TTL_MINUTES = 30;
const DAY_MS = 86_400_000;
const TOKEN_RE = /^[A-Za-z0-9_-]{20,100}$/;

class InvalidToken extends Error {}

/* ------------------------------------------------------------------ invitations */

/** Revokes every pending invitation of a user (used on resend, deactivation and acceptance). */
export async function revokeInvitations(userId: number) {
  await db
    .updateTable("invitations")
    .set({ revokedAt: new Date() })
    .where("userId", "=", userId)
    .where("acceptedAt", "is", null)
    .where("revokedAt", "is", null)
    .execute();
}

/**
 * Creates a fresh single-use invitation for an employee that already exists with status "invited",
 * revokes any earlier pending link, and emails the new one. Only a hash of the token is stored.
 */
export async function issueEmployeeInvitation(o: { userId: number; tenantId: number; invitedById: number | null; invitedByName: string }) {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * DAY_MS);
  await db.transaction().execute(async (trx) => {
    await trx
      .updateTable("invitations")
      .set({ revokedAt: new Date() })
      .where("userId", "=", o.userId)
      .where("acceptedAt", "is", null)
      .where("revokedAt", "is", null)
      .execute();
    await trx.insertInto("invitations").values({ tenantId: o.tenantId, userId: o.userId, tokenHash: hashToken(token), expiresAt, createdBy: o.invitedById }).execute();
  });
  const row = await db
    .selectFrom("users as u")
    .innerJoin("tenants as t", "t.id", "u.tenantId")
    .select(["u.name", "u.email", "u.jobTitle", "t.name as business"])
    .where("u.id", "=", o.userId)
    .executeTakeFirstOrThrow();
  const emailSent = await sendEmail(
    inviteEmail({ to: row.email, name: row.name, inviter: o.invitedByName, business: row.business, role: row.jobTitle, url: `${appUrl()}/invite/${token}`, days: INVITE_TTL_DAYS }),
  );
  return { emailSent };
}

export type InviteLookup =
  | { state: "valid"; email: string; name: string; business: string; brandColor: string; jobTitle: string }
  | { state: "expired" | "revoked" | "accepted" | "invalid" };

export async function lookupInvitation(token: string): Promise<InviteLookup> {
  if (!TOKEN_RE.test(token)) return { state: "invalid" };
  const row = await db
    .selectFrom("invitations as i")
    .innerJoin("users as u", "u.id", "i.userId")
    .innerJoin("tenants as t", "t.id", "i.tenantId")
    .select([
      "i.expiresAt",
      "i.acceptedAt",
      "i.revokedAt",
      "u.name",
      "u.email",
      "u.jobTitle",
      "u.status as userStatus",
      "t.name as business",
      "t.status as tenantStatus",
      "t.settings as tenantSettings",
    ])
    .where("i.tokenHash", "=", hashToken(token))
    .executeTakeFirst();
  if (!row) return { state: "invalid" };
  if (row.acceptedAt) return { state: "accepted" };
  if (row.revokedAt || row.userStatus === "deactivated" || row.tenantStatus !== "active") return { state: "revoked" };
  if (row.userStatus === "active") return { state: "accepted" };
  if (row.expiresAt.getTime() < Date.now()) return { state: "expired" };
  const settings = { ...DEFAULT_SETTINGS, ...row.tenantSettings };
  return { state: "valid", email: row.email, name: row.name, business: row.business, brandColor: settings.brandColor, jobTitle: row.jobTitle };
}

/** Atomically consumes the invitation, sets the password and activates the account. */
export async function acceptInvitation(token: string, name: string, password: string): Promise<{ userId: number; role: Role; sessionVersion: number }> {
  const fail = () => new HttpError(410, "INVITE_INVALID", "This invitation link is no longer valid. Ask your manager to send a new one.");
  if (!TOKEN_RE.test(token)) throw fail();
  const passwordHash = await hashPassword(password);
  try {
    return await db.transaction().execute(async (trx) => {
      // The conditional UPDATE is the single-use guard: two concurrent accepts cannot both claim it.
      const inv = await trx
        .updateTable("invitations")
        .set({ acceptedAt: new Date() })
        .where("tokenHash", "=", hashToken(token))
        .where("acceptedAt", "is", null)
        .where("revokedAt", "is", null)
        .where("expiresAt", ">", new Date())
        .returning(["userId", "tenantId"])
        .executeTakeFirst();
      if (!inv) throw new InvalidToken();
      const tenant = await trx.selectFrom("tenants").select("status").where("id", "=", inv.tenantId).executeTakeFirst();
      if (tenant?.status !== "active") throw new InvalidToken();
      const u = await trx
        .updateTable("users")
        .set({ passwordHash, name, status: "active", lastLoginAt: new Date() })
        .where("id", "=", inv.userId)
        .where("status", "=", "invited")
        .returning(["id", "role", "sessionVersion"])
        .executeTakeFirst();
      if (!u) throw new InvalidToken();
      await trx
        .updateTable("invitations")
        .set({ revokedAt: new Date() })
        .where("userId", "=", inv.userId)
        .where("acceptedAt", "is", null)
        .where("revokedAt", "is", null)
        .execute();
      return { userId: u.id, role: u.role as Role, sessionVersion: u.sessionVersion };
    });
  } catch (e) {
    if (e instanceof InvalidToken) throw fail();
    throw e;
  }
}

/* ------------------------------------------------------------------ password reset */

/**
 * Starts a password reset. Silent for unknown or inactive accounts so the caller can answer every request
 * identically (no account enumeration).
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const u = await db
    .selectFrom("users")
    .select(["id", "name", "email", "status"])
    .where(sql<string>`lower(email)`, "=", email.toLowerCase())
    .executeTakeFirst();
  if (!u || u.status !== "active") return;
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + RESET_TTL_MINUTES * 60_000);
  await db.transaction().execute(async (trx) => {
    await trx.updateTable("passwordResets").set({ usedAt: new Date() }).where("userId", "=", u.id).where("usedAt", "is", null).execute();
    await trx.insertInto("passwordResets").values({ userId: u.id, tokenHash: hashToken(token), expiresAt }).execute();
  });
  await sendEmail(resetEmail({ to: u.email, name: u.name, url: `${appUrl()}/reset-password?token=${token}`, minutes: RESET_TTL_MINUTES }));
  log.info("password reset requested", { userId: u.id });
}

export async function resetTokenState(token: string): Promise<"valid" | "invalid"> {
  if (!TOKEN_RE.test(token)) return "invalid";
  const row = await db
    .selectFrom("passwordResets as r")
    .innerJoin("users as u", "u.id", "r.userId")
    .select(["r.expiresAt", "r.usedAt", "u.status"])
    .where("r.tokenHash", "=", hashToken(token))
    .executeTakeFirst();
  if (!row || row.usedAt || row.status !== "active" || row.expiresAt.getTime() < Date.now()) return "invalid";
  return "valid";
}

/** Atomically consumes the reset token, sets the new password and signs the user out everywhere. */
export async function resetPassword(token: string, password: string): Promise<void> {
  const fail = () => new HttpError(410, "RESET_INVALID", "This reset link has expired or was already used. Request a new one.");
  if (!TOKEN_RE.test(token)) throw fail();
  const passwordHash = await hashPassword(password);
  try {
    await db.transaction().execute(async (trx) => {
      const r = await trx
        .updateTable("passwordResets")
        .set({ usedAt: new Date() })
        .where("tokenHash", "=", hashToken(token))
        .where("usedAt", "is", null)
        .where("expiresAt", ">", new Date())
        .returning("userId")
        .executeTakeFirst();
      if (!r) throw new InvalidToken();
      const u = await trx
        .updateTable("users")
        .set((eb) => ({ passwordHash, sessionVersion: eb("sessionVersion", "+", 1) }))
        .where("id", "=", r.userId)
        .where("status", "=", "active")
        .returning("id")
        .executeTakeFirst();
      if (!u) throw new InvalidToken();
      await trx.updateTable("passwordResets").set({ usedAt: new Date() }).where("userId", "=", r.userId).where("usedAt", "is", null).execute();
    });
  } catch (e) {
    if (e instanceof InvalidToken) throw fail();
    throw e;
  }
}

/** Changes the password of a signed-in user. Returns the new session version so the caller can re-issue this device's cookie. */
export async function changePassword(userId: number, current: string, next: string): Promise<{ sessionVersion: number }> {
  const u = await db.selectFrom("users").select("passwordHash").where("id", "=", userId).executeTakeFirst();
  if (!u || !(await verifyPassword(current, u.passwordHash))) {
    throw new HttpError(400, "WRONG_PASSWORD", "Your current password is incorrect.");
  }
  if (current === next) throw new HttpError(422, "VALIDATION", "Choose a password you aren't already using.");
  const passwordHash = await hashPassword(next);
  const r = await db
    .updateTable("users")
    .set((eb) => ({ passwordHash, sessionVersion: eb("sessionVersion", "+", 1) }))
    .where("id", "=", userId)
    .returning("sessionVersion")
    .executeTakeFirstOrThrow();
  await db.updateTable("passwordResets").set({ usedAt: new Date() }).where("userId", "=", userId).where("usedAt", "is", null).execute();
  return { sessionVersion: r.sessionVersion };
}
