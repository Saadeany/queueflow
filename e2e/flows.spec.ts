import { expect, test, type APIRequestContext } from "@playwright/test";
import { anonymous, branchId, loginAs, waitForHydration } from "./helpers";

interface OrderBody {
  order: { id: number; posNumber: string; trackToken: string; status: string };
}

test.describe.serial("employee order lifecycle (API)", () => {
  let sara: APIRequestContext;
  let downtown: number;
  const pos = `E2E-${Date.now() % 1_000_000}`;
  let orderId = 0;
  let token = "";

  test.beforeAll(async () => {
    sara = await loginAs("sara@dailygrind.example");
    downtown = await branchId(sara, "Downtown");
  });
  test.afterAll(async () => {
    await sara.dispose();
  });

  test("creates an order", async () => {
    const res = await sara.post("/api/orders", { data: { branchId: downtown, posNumber: pos } });
    expect(res.status()).toBe(201);
    const { order } = (await res.json()) as OrderBody;
    expect(order.posNumber).toBe(pos);
    expect(order.status).toBe("preparing");
    orderId = order.id;
    token = order.trackToken;
  });

  test("rejects a duplicate active order", async () => {
    const res = await sara.post("/api/orders", { data: { branchId: downtown, posNumber: pos } });
    expect(res.status()).toBe(409);
    const body = await res.json();
    expect(body.error.code).toBe("DUPLICATE_ACTIVE");
    expect(body.error.extra.existingId).toBe(orderId);
  });

  test("the branch display shows the new order", async ({ request }) => {
    const res = await request.get("/api/display/state", { headers: { "x-device-token": "qfd_demo_downtown_counter" } });
    expect(res.status()).toBe(200);
    const state = await res.json();
    expect(state.mode).toBe("order");
    expect(state.current.posNumber).toBe(pos);
  });

  test("the customer tracking page sees it as preparing", async ({ request }) => {
    const res = await request.get(`/api/track/${token}`);
    expect(res.status()).toBe(200);
    expect((await res.json()).state).toBe("preparing");
  });

  test("marks ready, and a second attempt conflicts", async ({ request }) => {
    const ready = await sara.patch(`/api/orders/${orderId}`, { data: { action: "ready" } });
    expect(ready.status()).toBe(200);
    const again = await sara.patch(`/api/orders/${orderId}`, { data: { action: "ready" } });
    expect(again.status()).toBe(409);
    expect((await again.json()).error.code).toBe("ALREADY_READY");
    expect((await (await request.get(`/api/track/${token}`)).json()).state).toBe("ready");
  });

  test("marks collected, after which the customer link is finished", async ({ request }) => {
    const done = await sara.patch(`/api/orders/${orderId}`, { data: { action: "complete" } });
    expect(done.status()).toBe(200);
    expect((await sara.patch(`/api/orders/${orderId}`, { data: { action: "complete" } })).status()).toBe(409);
    expect((await (await request.get(`/api/track/${token}`)).json()).state).toBe("completed");
  });
});

test("concurrent creates of the same POS number produce exactly one order", async () => {
  const sara = await loginAs("sara@dailygrind.example");
  const downtown = await branchId(sara, "Downtown");
  const pos = `RACE-${Date.now() % 1_000_000}`;
  const results = await Promise.all(Array.from({ length: 6 }, () => sara.post("/api/orders", { data: { branchId: downtown, posNumber: pos } })));
  const statuses = results.map((r) => r.status());
  expect(statuses.filter((s) => s === 201)).toHaveLength(1);
  expect(statuses.filter((s) => s === 409)).toHaveLength(5);
  const created = results.find((r) => r.status() === 201)!;
  const { order } = (await created.json()) as OrderBody;
  await sara.patch(`/api/orders/${order.id}`, { data: { action: "cancel" } }); // tidy up
  await sara.dispose();
});

test.describe("authorization", () => {
  test("anonymous users are rejected by the API and redirected from pages", async () => {
    const anon = await anonymous();
    expect((await anon.get("/api/team")).status()).toBe(401);
    expect((await anon.get("/api/orders")).status()).toBe(401);
    const page = await anon.get("/work");
    expect(page.url()).toContain("/login");
    await anon.dispose();
  });

  test("an employee cannot use owner endpoints or other branches", async () => {
    const owner = await loginAs("owner@dailygrind.example");
    const newCairo = await branchId(owner, "New Cairo");
    await owner.dispose();

    const sara = await loginAs("sara@dailygrind.example");
    expect((await sara.get("/api/team")).status()).toBe(403);
    expect((await sara.get("/api/displays")).status()).toBe(403);
    const other = await sara.get(`/api/orders?branchId=${newCairo}`);
    expect(other.status()).toBe(403);
    expect((await other.json()).error.code).toBe("BRANCH_FORBIDDEN");
    await sara.dispose();
  });

  test("an owner cannot be reached by an employee-only role check", async () => {
    const owner = await loginAs("owner@dailygrind.example");
    expect((await owner.get("/api/team")).status()).toBe(200);
    expect((await owner.get("/api/analytics")).status()).toBe(200);
    await owner.dispose();
  });
});

test("an employee can sign in through the UI and reach the operations dashboard", async ({ page }) => {
  await page.goto("/login");
  await waitForHydration(page);
  await page.getByRole("button", { name: /Employee — Sara/ }).click();
  await expect(page.getByLabel("Email")).toHaveValue("sara@dailygrind.example");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/work$/);
  await expect(page.getByRole("heading", { name: "New order" })).toBeVisible();
});
