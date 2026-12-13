import { expect, request, type APIRequestContext, type Page } from "@playwright/test";

export const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${process.env.PORT ?? 3000}`;
export const DEMO_PASSWORD = "queueflow-demo";

/** Signs in through the real login endpoint and returns a request context that carries the session cookie. */
export async function loginAs(email: string): Promise<APIRequestContext> {
  const ctx = await request.newContext({ baseURL: BASE_URL });
  const res = await ctx.post("/api/auth/login", { data: { email, password: DEMO_PASSWORD } });
  expect(res.status(), `login as ${email}: ${await res.text()}`).toBe(200);
  return ctx;
}

export async function anonymous(): Promise<APIRequestContext> {
  return request.newContext({ baseURL: BASE_URL });
}

export interface Branch {
  id: number;
  name: string;
}
export async function branchId(ctx: APIRequestContext, name: string): Promise<number> {
  const res = await ctx.get("/api/branches");
  expect(res.status()).toBe(200);
  const { branches } = (await res.json()) as { branches: Branch[] };
  const found = branches.find((b) => b.name === name);
  if (!found) throw new Error(`Branch "${name}" not visible to this user`);
  return found.id;
}

/**
 * Waits until React has hydrated the page (the server-rendered HTML is visible before it is interactive).
 * Typing into a react-hook-form field before hydration is wiped when React attaches, which makes tests flaky.
 * If a Content-Security-Policy blocked the scripts, this times out, which is exactly what we want to detect.
 */
export async function waitForHydration(page: Page, selector = "form") {
  await page.waitForFunction(
    (sel) => {
      const el = document.querySelector(sel);
      return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$") || k.startsWith("__reactProps$"));
    },
    selector,
    { timeout: 30_000 },
  );
}

/** Like loginAs, but with an explicit password (for accounts created during a test). */
export async function loginWith(email: string, password: string): Promise<{ ctx: APIRequestContext; status: number }> {
  const ctx = await request.newContext({ baseURL: BASE_URL });
  const res = await ctx.post("/api/auth/login", { data: { email, password } });
  return { ctx, status: res.status() };
}
