import { expect, test } from "@playwright/test";
import { anonymous, BASE_URL, DEMO_PASSWORD, waitForHydration } from "./helpers";

test.describe("security", () => {
  test("pages carry the security headers and a nonce-based CSP", async ({ request }) => {
    const res = await request.get("/login");
    const h = res.headers();
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["content-security-policy"]).toContain("object-src 'none'");
    expect(h["content-security-policy"]).toMatch(/script-src [^;]*'nonce-/);
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["referrer-policy"]).toBeTruthy();
    expect(h["x-powered-by"]).toBeUndefined();
  });

  test("the app hydrates under the CSP (no violations reported)", async ({ page }) => {
    const violations: string[] = [];
    page.on("console", (m) => {
      if (/content security policy/i.test(m.text())) violations.push(m.text());
    });
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Sign in to QueueFlow" })).toBeVisible();
    await waitForHydration(page); // fails if the CSP blocks the app's scripts
    const email = page.getByLabel("Email");
    await email.fill("someone@example.com");
    await expect(email).toHaveValue("someone@example.com"); // React is interactive and keeps the value
    expect(violations).toEqual([]);
  });

  test("cross-origin state-changing requests are rejected", async ({ request }) => {
    const bad = await request.post("/api/auth/logout", { headers: { origin: "https://evil.example" } });
    expect(bad.status()).toBe(403);
    expect((await bad.json()).error.code).toBe("BAD_ORIGIN");
    const good = await request.post("/api/auth/logout", { headers: { origin: BASE_URL } });
    expect(good.status()).toBe(200);
  });

  test("login is rate limited per email", async () => {
    const ctx = await anonymous();
    const email = `ratelimit-${Date.now()}@example.com`;
    const statuses: number[] = [];
    let last = null;
    for (let i = 0; i < 9; i++) {
      last = await ctx.post("/api/auth/login", { data: { email, password: "wrong-password" } });
      statuses.push(last.status());
    }
    expect(statuses.slice(0, 8).every((s) => s === 401)).toBe(true);
    expect(statuses[8]).toBe(429);
    expect(Number(last!.headers()["retry-after"])).toBeGreaterThan(0);
    await ctx.dispose();
  });

  test("unknown email and wrong password are indistinguishable", async () => {
    const ctx = await anonymous();
    const unknown = await ctx.post("/api/auth/login", { data: { email: `nobody-${Date.now()}@example.com`, password: "whatever-123" } });
    const wrong = await ctx.post("/api/auth/login", { data: { email: "sara@dailygrind.example", password: "definitely-wrong" } });
    expect(unknown.status()).toBe(401);
    expect(wrong.status()).toBe(401);
    expect((await unknown.json()).error.message).toBe((await wrong.json()).error.message);
    await ctx.dispose();
  });

  test("session cookie is HttpOnly and SameSite=Lax", async () => {
    const ctx = await anonymous();
    const res = await ctx.post("/api/auth/login", { data: { email: "sara@dailygrind.example", password: DEMO_PASSWORD } });
    expect(res.status()).toBe(200);
    const cookie = res.headers()["set-cookie"] ?? "";
    expect(cookie).toContain("qf_session=");
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    await ctx.dispose();
  });

  test("push subscriptions to non-push hosts are rejected (SSRF guard)", async ({ request }) => {
    const redirect = await request.get("/api/demo/track?order=A-1046", { maxRedirects: 0 });
    test.skip(redirect.status() === 404, "demo mode is off");
    const token = (redirect.headers()["location"] ?? "").split("/").pop()!;
    expect(token.length).toBeGreaterThan(10);
    const keys = { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" };
    for (const endpoint of ["http://127.0.0.1:9/hook", "https://internal.example.com/hook", "https://169.254.169.254/latest/meta-data"]) {
      const res = await request.post(`/api/track/${token}/push`, { data: { subscription: { endpoint, keys } } });
      expect(res.status(), endpoint).toBe(422);
    }
  });

  test("malformed tracking tokens are not found", async ({ request }) => {
    expect((await request.get("/api/track/short")).status()).toBe(404);
    expect((await request.get("/api/track/" + "a".repeat(30))).status()).toBe(404);
  });

  test("readiness endpoint reports database health", async ({ request }) => {
    const res = await request.get("/api/ready");
    expect(res.status()).toBe(200);
    expect((await res.json()).db).toBe(true);
  });
});
