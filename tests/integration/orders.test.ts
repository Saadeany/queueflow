import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// transitionOrder() schedules a push via next/server's after(), which only works inside a request.
vi.mock("next/server", () => ({ after: () => {} }));

import { closeDb, db } from "@/db";
import { createOrder, transitionOrder } from "@/lib/server/orders";
import { isUniqueViolation } from "@/lib/server/db-errors";
import { HttpError } from "@/lib/server/http";
import { DEFAULT_SETTINGS, type SessionUser } from "@/lib/types";

// These tests need a real Postgres. They are skipped unless TEST_DATABASE_URL is set
// (tests/global-setup.ts then wipes that database and applies the migrations).
const suite = describe.skipIf(!process.env.TEST_DATABASE_URL);

suite("orders against a real database", () => {
  let tenantId: number;
  let mainId: number;
  let otherId: number;
  let cashier: SessionUser;
  let outsider: SessionUser;

  const userFor = (branchIds: number[], extra: Partial<SessionUser> = {}): SessionUser => ({
    id: 1,
    name: "Test Cashier",
    email: "cashier@test.example",
    role: "employee",
    jobTitle: "Cashier",
    tenantId,
    tenantName: "Test Co",
    branchIds,
    canViewHistory: true,
    canCancel: true,
    ...extra,
  });

  beforeAll(async () => {
    const tenant = await db.insertInto("tenants").values({ name: "Test Co", slug: `test-${Date.now()}`, settings: DEFAULT_SETTINGS }).returningAll().executeTakeFirstOrThrow();
    tenantId = tenant.id;
    const main = await db.insertInto("branches").values({ tenantId, name: "Main", code: "M" }).returningAll().executeTakeFirstOrThrow();
    const other = await db.insertInto("branches").values({ tenantId, name: "Other", code: "O" }).returningAll().executeTakeFirstOrThrow();
    mainId = main.id;
    otherId = other.id;
    cashier = userFor([mainId]);
    outsider = userFor([otherId]);
  });

  afterAll(async () => {
    await closeDb();
  });

  it("lets exactly one of many concurrent creates win for the same POS number", async () => {
    const results = await Promise.allSettled(Array.from({ length: 6 }, () => createOrder(cashier, mainId, "R-100")));
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(5);
    for (const r of rejected) {
      expect(r.reason).toBeInstanceOf(HttpError);
      expect((r.reason as HttpError).code).toBe("DUPLICATE_ACTIVE");
    }
  });

  it("walks an order through ready and collected, then frees the number for reuse", async () => {
    const o = await createOrder(cashier, mainId, "R-200");
    await expect(transitionOrder(cashier, o.id, "complete")).rejects.toMatchObject({ code: "NOT_READY" });
    const ready = await transitionOrder(cashier, o.id, "ready");
    expect(ready.status).toBe("ready");
    await expect(transitionOrder(cashier, o.id, "ready")).rejects.toMatchObject({ code: "ALREADY_READY" });
    const done = await transitionOrder(cashier, o.id, "complete");
    expect(done.status).toBe("completed");
    const again = await createOrder(cashier, mainId, "R-200");
    expect(again.id).not.toBe(o.id);
  });

  it("enforces who may cancel", async () => {
    const o = await createOrder(cashier, mainId, "R-300");
    await expect(transitionOrder({ ...cashier, canCancel: false }, o.id, "cancel")).rejects.toMatchObject({ status: 403 });
    const cancelled = await transitionOrder(cashier, o.id, "cancel");
    expect(cancelled.status).toBe("cancelled");
  });

  it("keeps branches isolated", async () => {
    await expect(createOrder(outsider, mainId, "R-400")).rejects.toMatchObject({ code: "BRANCH_FORBIDDEN" });
  });
});

suite("database constraints", () => {
  let tenantId: number;

  beforeAll(async () => {
    const t = await db.insertInto("tenants").values({ name: "Constraint Co", slug: `constraint-${Date.now()}`, settings: DEFAULT_SETTINGS }).returningAll().executeTakeFirstOrThrow();
    tenantId = t.id;
  });

  afterAll(async () => {
    await closeDb();
  });

  it("treats emails as case-insensitively unique", async () => {
    await db.insertInto("users").values({ tenantId, role: "employee", name: "A", email: "Dup@test.example" }).execute();
    const err = await db.insertInto("users").values({ tenantId, role: "employee", name: "B", email: "dup@test.example" }).execute().catch((e: unknown) => e);
    expect(isUniqueViolation(err, "users_email_lower_idx")).toBe(true);
  });

  it("only allows platform admins to have no tenant", async () => {
    await expect(db.insertInto("users").values({ tenantId: null, role: "employee", name: "C", email: "c@test.example" }).execute()).rejects.toMatchObject({ code: "23514" });
    await expect(db.insertInto("users").values({ tenantId, role: "super_admin", name: "D", email: "d@test.example" }).execute()).rejects.toMatchObject({ code: "23514" });
  });

  it("rejects unknown order statuses", async () => {
    const b = await db.insertInto("branches").values({ tenantId, name: "B", code: "B" }).returningAll().executeTakeFirstOrThrow();
    await expect(
      db.insertInto("orders").values({ tenantId, branchId: b.id, posNumber: "X-1", trackToken: `tok-${Date.now()}`, status: "bogus" }).execute(),
    ).rejects.toMatchObject({ code: "23514" });
  });
});
