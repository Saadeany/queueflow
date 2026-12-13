import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// Capture outgoing email instead of sending it.
const outbox = vi.hoisted(() => [] as { to: string; subject: string; text: string; html: string }[]);
vi.mock("@/lib/server/email", () => ({
  sendEmail: async (m: { to: string; subject: string; text: string; html: string }) => {
    outbox.push(m);
    return true;
  },
}));

import { sql } from "kysely";
import { closeDb, db } from "@/db";
import { hashToken, verifyPassword } from "@/lib/server/auth";
import {
  acceptInvitation, changePassword, issueEmployeeInvitation, lookupInvitation, requestPasswordReset,
  resetPassword, resetTokenState, revokeInvitations,
} from "@/lib/server/accounts";
import { DEFAULT_SETTINGS } from "@/lib/types";

// Needs a real Postgres (TEST_DATABASE_URL); skipped otherwise.
const suite = describe.skipIf(!process.env.TEST_DATABASE_URL);

const STRONG = "Correct-horse-9";
const tokenFrom = (re: RegExp) => {
  const m = outbox[outbox.length - 1]?.text.match(re);
  if (!m) throw new Error("no matching email in outbox");
  return m[1];
};
const inviteToken = () => tokenFrom(/\/invite\/([A-Za-z0-9_-]+)/);
const resetToken = () => tokenFrom(/reset-password\?token=([A-Za-z0-9_-]+)/);

suite("account lifecycle against a real database", () => {
  let tenantId: number;
  let ownerId: number;
  let n = 0;

  async function newInvitedEmployee() {
    const email = `emp-${Date.now()}-${n++}@test.example`;
    const u = await db
      .insertInto("users")
      .values({ tenantId, role: "employee", name: "New Hire", email, jobTitle: "Cashier", status: "invited" })
      .returningAll()
      .executeTakeFirstOrThrow();
    return u;
  }
  const invite = (userId: number) => issueEmployeeInvitation({ userId, tenantId, invitedById: ownerId, invitedByName: "Layla" });

  beforeAll(async () => {
    const t = await db.insertInto("tenants").values({ name: "Acct Co", slug: `acct-${Date.now()}`, settings: DEFAULT_SETTINGS }).returningAll().executeTakeFirstOrThrow();
    tenantId = t.id;
    const o = await db.insertInto("users").values({ tenantId, role: "owner", name: "Layla", email: `owner-${Date.now()}@test.example`, status: "active" }).returningAll().executeTakeFirstOrThrow();
    ownerId = o.id;
  });
  afterAll(async () => {
    await closeDb();
  });

  it("emails an invitation, stores only a hash, and the link is valid", async () => {
    const u = await newInvitedEmployee();
    expect((await invite(u.id)).emailSent).toBe(true);
    const mail = outbox[outbox.length - 1];
    expect(mail.to).toBe(u.email);
    expect(mail.text).toContain("Acct Co");
    const token = inviteToken();
    const stored = await db.selectFrom("invitations").selectAll().where("userId", "=", u.id).execute();
    expect(stored).toHaveLength(1);
    expect(stored[0].tokenHash).toBe(hashToken(token));
    expect(stored[0].tokenHash).not.toContain(token);
    const lookup = await lookupInvitation(token);
    expect(lookup).toMatchObject({ state: "valid", email: u.email, business: "Acct Co", jobTitle: "Cashier" });
  });

  it("accepting activates the account, sets the password and can only happen once", async () => {
    const u = await newInvitedEmployee();
    await invite(u.id);
    const token = inviteToken();
    const r = await acceptInvitation(token, "Eve Employee", STRONG);
    expect(r).toMatchObject({ userId: u.id, role: "employee", sessionVersion: 0 });
    const row = await db.selectFrom("users").selectAll().where("id", "=", u.id).executeTakeFirstOrThrow();
    expect(row.status).toBe("active");
    expect(row.name).toBe("Eve Employee");
    expect(await verifyPassword(STRONG, row.passwordHash)).toBe(true);
    await expect(acceptInvitation(token, "Eve", STRONG)).rejects.toMatchObject({ code: "INVITE_INVALID" });
    expect(await lookupInvitation(token)).toEqual({ state: "accepted" });
  });

  it("only one of several concurrent accepts wins", async () => {
    const u = await newInvitedEmployee();
    await invite(u.id);
    const token = inviteToken();
    const results = await Promise.allSettled(Array.from({ length: 4 }, () => acceptInvitation(token, "Racer", STRONG)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });

  it("resending revokes the previous link", async () => {
    const u = await newInvitedEmployee();
    await invite(u.id);
    const first = inviteToken();
    await invite(u.id);
    const second = inviteToken();
    expect(second).not.toBe(first);
    expect(await lookupInvitation(first)).toEqual({ state: "revoked" });
    expect((await lookupInvitation(second)).state).toBe("valid");
    await expect(acceptInvitation(first, "X Person", STRONG)).rejects.toMatchObject({ code: "INVITE_INVALID" });
  });

  it("expired and revoked-by-deactivation links cannot be used", async () => {
    const a = await newInvitedEmployee();
    await invite(a.id);
    const expired = inviteToken();
    await db.updateTable("invitations").set({ expiresAt: new Date(Date.now() - 1000) }).where("userId", "=", a.id).execute();
    expect(await lookupInvitation(expired)).toEqual({ state: "expired" });
    await expect(acceptInvitation(expired, "X Person", STRONG)).rejects.toMatchObject({ code: "INVITE_INVALID" });

    const b = await newInvitedEmployee();
    await invite(b.id);
    const t = inviteToken();
    await db.updateTable("users").set({ status: "deactivated" }).where("id", "=", b.id).execute();
    await revokeInvitations(b.id);
    expect(await lookupInvitation(t)).toEqual({ state: "revoked" });
    await expect(acceptInvitation(t, "X Person", STRONG)).rejects.toMatchObject({ code: "INVITE_INVALID" });
  });

  it("garbage tokens are invalid", async () => {
    expect(await lookupInvitation("nope")).toEqual({ state: "invalid" });
    expect(await lookupInvitation("a".repeat(43))).toEqual({ state: "invalid" });
    await expect(acceptInvitation("nope", "X Person", STRONG)).rejects.toMatchObject({ code: "INVITE_INVALID" });
  });

  describe("password reset and change", () => {
    let email: string;
    let userId: number;
    beforeAll(async () => {
      const u = await newInvitedEmployee();
      await invite(u.id);
      await acceptInvitation(inviteToken(), "Reset Person", STRONG);
      email = u.email;
      userId = u.id;
    });

    it("stays silent for unknown and not-yet-active accounts (no enumeration)", async () => {
      const before = outbox.length;
      await requestPasswordReset(`nobody-${Date.now()}@test.example`);
      const pending = await newInvitedEmployee();
      await requestPasswordReset(pending.email);
      expect(outbox.length).toBe(before);
    });

    it("emails a reset link that works once, changes the password and invalidates old sessions", async () => {
      await requestPasswordReset(email.toUpperCase()); // case-insensitive
      expect(outbox[outbox.length - 1].to).toBe(email);
      const token = resetToken();
      expect(await resetTokenState(token)).toBe("valid");
      await resetPassword(token, "Brand-new-pass-7");
      const row = await db.selectFrom("users").selectAll().where("id", "=", userId).executeTakeFirstOrThrow();
      expect(await verifyPassword("Brand-new-pass-7", row.passwordHash)).toBe(true);
      expect(await verifyPassword(STRONG, row.passwordHash)).toBe(false);
      expect(row.sessionVersion).toBe(1);
      expect(await resetTokenState(token)).toBe("invalid");
      await expect(resetPassword(token, "Another-pass-8")).rejects.toMatchObject({ code: "RESET_INVALID" });
    });

    it("a newer reset request invalidates the older link", async () => {
      await requestPasswordReset(email);
      const first = resetToken();
      await requestPasswordReset(email);
      const second = resetToken();
      expect(await resetTokenState(first)).toBe("invalid");
      expect(await resetTokenState(second)).toBe("valid");
    });

    it("expired reset links are rejected", async () => {
      await requestPasswordReset(email);
      const token = resetToken();
      await db.updateTable("passwordResets").set({ expiresAt: new Date(Date.now() - 1000) }).where("tokenHash", "=", hashToken(token)).execute();
      expect(await resetTokenState(token)).toBe("invalid");
      await expect(resetPassword(token, "Another-pass-8")).rejects.toMatchObject({ code: "RESET_INVALID" });
    });

    it("change password needs the current password, bumps the session version and burns pending resets", async () => {
      await requestPasswordReset(email);
      const pendingReset = resetToken();
      await expect(changePassword(userId, "wrong-password", "Newer-pass-1234")).rejects.toMatchObject({ code: "WRONG_PASSWORD" });
      await expect(changePassword(userId, "Brand-new-pass-7", "Brand-new-pass-7")).rejects.toMatchObject({ status: 422 });
      const r = await changePassword(userId, "Brand-new-pass-7", "Newer-pass-1234");
      expect(r.sessionVersion).toBe(2);
      const row = await db.selectFrom("users").select(["passwordHash", "sessionVersion"]).where("id", "=", userId).executeTakeFirstOrThrow();
      expect(await verifyPassword("Newer-pass-1234", row.passwordHash)).toBe(true);
      expect(await resetTokenState(pendingReset)).toBe("invalid");
    });
  });

  it("migration 0002 exists in the schema", async () => {
    const r = await sql<{ n: number }>`select count(*)::int as n from information_schema.columns where table_name = 'users' and column_name = 'session_version'`.execute(db);
    expect(r.rows[0].n).toBe(1);
  });
});
