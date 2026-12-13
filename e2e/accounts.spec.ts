import { expect, test, type APIRequestContext } from "@playwright/test";
import { addInvitation, addPasswordReset } from "./db";
import { anonymous, branchId, loginAs, loginWith, waitForHydration } from "./helpers";

test.describe.serial("account lifecycle: invite, activate, reset, change password", () => {
  let email = ""; // unique per attempt, so a retry does not collide with the previous run or hit the login rate limit
  const p1 = "FirstPassw0rd-x";
  const p2 = "SecondPassw0rd-y";
  const p3 = "ThirdPassw0rd-z";
  let owner: APIRequestContext;
  let downtown: number;

  test.beforeAll(async () => {
    email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
    owner = await loginAs("owner@dailygrind.example");
    downtown = await branchId(owner, "Downtown");
  });
  test.afterAll(async () => {
    await owner.dispose();
  });

  test("an owner invites an employee: the invitation is emailed and the account cannot sign in yet", async () => {
    const res = await owner.post("/api/team", { data: { name: "E2E Employee", email, jobTitle: "Cashier", branchIds: [downtown] } });
    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.emailSent).toBe(true);
    expect(body.member.status).toBe("invited");
    const dup = await owner.post("/api/team", { data: { name: "Again", email: email.toUpperCase(), jobTitle: "Cashier", branchIds: [downtown] } });
    expect(dup.status()).toBe(409);
    const anon = await anonymous();
    const login = await anon.post("/api/auth/login", { data: { email, password: p1 } });
    expect(login.status()).toBe(401); // no password exists yet
    await anon.dispose();
  });

  test("the invitee activates the account through the invitation page", async ({ page }) => {
    const token = await addInvitation(email);
    await page.goto(`/invite/${token}`);
    await expect(page.getByRole("heading", { name: /Join The Daily Grind/ })).toBeVisible();
    await waitForHydration(page);
    await page.getByLabel("Password", { exact: true }).fill(p1);
    await page.getByLabel("Confirm password").fill(p1);
    await page.getByRole("button", { name: "Activate account" }).click();
    await expect(page).toHaveURL(/\/work$/);
    await expect(page.getByRole("heading", { name: "New order" })).toBeVisible();
    // the link is single-use
    await page.goto(`/invite/${token}`);
    await expect(page.getByRole("heading", { name: "Invitation already accepted" })).toBeVisible();
  });

  test("a weak password is rejected by the server as well as the form", async () => {
    const anon = await anonymous();
    const token = await addInvitation(email);
    const res = await anon.post("/api/auth/accept-invite", { data: { token, name: "Weak", password: "weakpass" } });
    expect(res.status()).toBe(422);
    await anon.dispose();
  });

  test("forgot password answers identically for known and unknown emails", async () => {
    const anon = await anonymous();
    const known = await anon.post("/api/auth/forgot-password", { data: { email } });
    const unknown = await anon.post("/api/auth/forgot-password", { data: { email: `nobody-${Date.now()}@example.com` } });
    expect(known.status()).toBe(200);
    expect(unknown.status()).toBe(200);
    expect(await known.json()).toEqual(await unknown.json());
    await anon.dispose();
  });

  test("a reset link sets a new password, signs out other sessions and works once", async ({ page }) => {
    const { ctx: oldSession, status } = await loginWith(email, p1);
    expect(status).toBe(200);
    expect((await oldSession.get("/api/branches")).status()).toBe(200);

    const token = await addPasswordReset(email);
    await page.goto(`/reset-password?token=${token}`);
    await waitForHydration(page);
    await page.getByLabel("New password", { exact: true }).fill(p2);
    await page.getByLabel("Confirm password").fill(p2);
    await page.getByRole("button", { name: "Update password" }).click();
    await expect(page.getByRole("heading", { name: "Password updated" })).toBeVisible();

    expect((await oldSession.get("/api/branches")).status()).toBe(401); // old session is gone
    expect((await loginWith(email, p1)).status).toBe(401);
    const fresh = await loginWith(email, p2);
    expect(fresh.status).toBe(200);
    await oldSession.dispose();
    await fresh.ctx.dispose();

    await page.goto(`/reset-password?token=${token}`);
    await expect(page.getByRole("heading", { name: "This reset link has expired" })).toBeVisible();
  });

  test("changing the password signs out other devices but keeps this one signed in", async () => {
    const a = await loginWith(email, p2);
    const b = await loginWith(email, p2);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);

    const wrong = await a.ctx.post("/api/auth/change-password", { data: { currentPassword: "not-my-password", newPassword: p3 } });
    expect(wrong.status()).toBe(400);
    expect((await wrong.json()).error.code).toBe("WRONG_PASSWORD");
    const weak = await a.ctx.post("/api/auth/change-password", { data: { currentPassword: p2, newPassword: "short" } });
    expect(weak.status()).toBe(422);

    const ok = await a.ctx.post("/api/auth/change-password", { data: { currentPassword: p2, newPassword: p3 } });
    expect(ok.status()).toBe(200);
    expect((await a.ctx.get("/api/branches")).status()).toBe(200); // this device stays signed in
    expect((await b.ctx.get("/api/branches")).status()).toBe(401); // the other device does not
    const last = await loginWith(email, p3);
    expect(last.status).toBe(200);
    await Promise.all([a.ctx.dispose(), b.ctx.dispose(), last.ctx.dispose()]);
  });

  test("a deactivated employee's pending invitation stops working and resend replaces the old link", async () => {
    const e2 = `e2e-pending-${Date.now()}@example.com`;
    const created = await owner.post("/api/team", { data: { name: "Pending Person", email: e2, jobTitle: "Employee", branchIds: [downtown] } });
    expect(created.status()).toBe(201);
    const memberId = (await created.json()).member.id as number;

    const oldToken = await addInvitation(e2);
    const resend = await owner.patch(`/api/team/${memberId}`, { data: { resend: true } });
    expect(resend.status()).toBe(200);
    expect((await resend.json()).emailSent).toBe(true);
    const page = await anonymous();
    const stale = await page.post("/api/auth/accept-invite", { data: { token: oldToken, name: "Pending Person", password: "ValidPassw0rd-1" } });
    expect(stale.status()).toBe(410); // replaced by the resend

    const fresh = await addInvitation(e2);
    expect((await owner.patch(`/api/team/${memberId}`, { data: { status: "deactivated" } })).status()).toBe(200);
    const dead = await page.post("/api/auth/accept-invite", { data: { token: fresh, name: "Pending Person", password: "ValidPassw0rd-1" } });
    expect(dead.status()).toBe(410);
    await page.dispose();
  });
});
