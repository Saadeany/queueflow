import { after } from "next/server";
import { sql } from "kysely";
import { db } from "@/db";
import type { BranchRow, DisplayRow, OrderRow } from "@/db/types";
import type { ActivityDTO, BranchDTO, DisplayConnection, DisplayDTO, OrderDTO, OrderStatus, SessionUser } from "@/lib/types";
import { HttpError } from "./http";
import { randomToken } from "./auth";
import { notifyReady } from "./push";
import { isUniqueViolation } from "./db-errors";

export function tenantOf(user: SessionUser) {
  if (!user.tenantId) throw new HttpError(403, "FORBIDDEN", "This account is not linked to a business.");
  return user.tenantId;
}

export async function accessibleBranches(user: SessionUser): Promise<BranchRow[]> {
  const tenantId = tenantOf(user);
  const all = await db.selectFrom("branches").selectAll().where("tenantId", "=", tenantId).orderBy("id").execute();
  if (user.role === "owner") return all;
  return all.filter((b) => user.branchIds.includes(b.id) && b.status === "active");
}

export async function assertBranch(user: SessionUser, branchId: number): Promise<BranchRow> {
  const b = (await accessibleBranches(user)).find((x) => x.id === branchId);
  if (!b) throw new HttpError(403, "BRANCH_FORBIDDEN", "You don't have access to this branch.");
  return b;
}

const iso = (d: Date | null) => (d ? d.toISOString() : null);

export function connectionOf(status: string, lastSeen: Date | null): DisplayConnection {
  if (status === "revoked") return "revoked";
  if (!lastSeen) return "never";
  return Date.now() - lastSeen.getTime() < 20_000 ? "online" : "offline";
}

export function toOrderDTO(o: OrderRow, branchName: string, subscribers = 0): OrderDTO {
  return {
    id: o.id,
    trackToken: o.trackToken,
    posNumber: o.posNumber,
    branchId: o.branchId,
    branchName,
    status: o.status as OrderStatus,
    createdAt: o.createdAt.toISOString(),
    readyAt: iso(o.readyAt),
    completedAt: iso(o.completedAt),
    cancelledAt: iso(o.cancelledAt),
    createdByName: o.createdByName,
    readyByName: o.readyByName,
    prepSeconds: o.readyAt ? Math.round((o.readyAt.getTime() - o.createdAt.getTime()) / 1000) : null,
    notifyOutcome: o.notifyOutcome as OrderDTO["notifyOutcome"],
    subscribers,
  };
}

export interface OrderQuery {
  branchId?: number;
  statuses?: OrderStatus[];
  from?: Date;
  to?: Date;
  q?: string;
  limit?: number;
}

export async function listOrders(user: SessionUser, query: OrderQuery): Promise<OrderDTO[]> {
  const tenantId = tenantOf(user);
  const allowed = await accessibleBranches(user);
  const names = new Map(allowed.map((b) => [b.id, b.name]));
  let ids = allowed.map((b) => b.id);
  if (query.branchId) {
    if (!names.has(query.branchId)) throw new HttpError(403, "BRANCH_FORBIDDEN", "You don't have access to this branch.");
    ids = [query.branchId];
  }
  if (!ids.length) return [];
  let qb = db
    .selectFrom("orders")
    .selectAll("orders")
    .select(sql<number>`(select count(*)::int from push_subscriptions p where p.order_id = orders.id)`.as("subs"))
    .where("orders.tenantId", "=", tenantId)
    .where("orders.branchId", "in", ids);
  if (query.statuses?.length) qb = qb.where("orders.status", "in", query.statuses);
  if (query.from) qb = qb.where("orders.createdAt", ">=", query.from);
  if (query.to) qb = qb.where("orders.createdAt", "<=", query.to);
  if (query.q) qb = qb.where("orders.posNumber", "ilike", `%${query.q.replace(/[%_\\]/g, "")}%`);
  const rows = await qb.orderBy("orders.createdAt", "desc").limit(query.limit ?? 200).execute();
  return rows.map((r) => toOrderDTO(r, names.get(r.branchId) ?? "", r.subs));
}

async function logEvent(o: OrderRow, type: string, message: string, actor: string) {
  await db
    .insertInto("orderEvents")
    .values({ tenantId: o.tenantId, branchId: o.branchId, orderId: o.id, posNumber: o.posNumber, type, message, actorName: actor })
    .execute();
}

export async function createOrder(user: SessionUser, branchId: number, posNumberRaw: string): Promise<OrderDTO> {
  const branch = await assertBranch(user, branchId);
  if (branch.status !== "active") throw new HttpError(409, "BRANCH_INACTIVE", "This branch is inactive.");
  const posNumber = posNumberRaw.trim().toUpperCase();
  const findActive = () =>
    db
      .selectFrom("orders")
      .selectAll()
      .where("branchId", "=", branchId)
      .where("posNumber", "=", posNumber)
      .where("status", "in", ["preparing", "ready"])
      .executeTakeFirst();
  const dupeError = (d: OrderRow) =>
    new HttpError(409, "DUPLICATE_ACTIVE", `Order ${posNumber} is already active at ${branch.name}.`, { existingId: d.id, status: d.status });

  const dupe = await findActive();
  if (dupe) throw dupeError(dupe);
  let o: OrderRow;
  try {
    o = await db
      .insertInto("orders")
      .values({ tenantId: branch.tenantId, branchId, posNumber, trackToken: randomToken(16), createdByName: user.name })
      .returningAll()
      .executeTakeFirstOrThrow();
  } catch (e) {
    // Two concurrent requests can both pass the check above; the partial unique index decides the winner.
    if (isUniqueViolation(e, "orders_active_pos_idx")) {
      const d = await findActive();
      if (d) throw dupeError(d);
    }
    throw e;
  }
  await logEvent(o, "created", `${user.name} created order ${posNumber}`, user.name);
  return toOrderDTO(o, branch.name);
}

export async function transitionOrder(user: SessionUser, id: number, action: "ready" | "cancel" | "complete"): Promise<OrderDTO> {
  const tenantId = tenantOf(user);
  const o = await db.selectFrom("orders").selectAll().where("id", "=", id).where("tenantId", "=", tenantId).executeTakeFirst();
  if (!o) throw new HttpError(404, "NOT_FOUND", "Order not found.");
  const branch = await assertBranch(user, o.branchId);
  const now = new Date();
  const fail = (cur: string) => {
    const map: Record<string, [string, string]> = {
      ready: ["ALREADY_READY", `Order ${o.posNumber} is already marked as ready.`],
      cancelled: ["CANCELLED", `Order ${o.posNumber} was cancelled.`],
      completed: ["COMPLETED", `Order ${o.posNumber} has already been collected.`],
      preparing: ["NOT_READY", `Order ${o.posNumber} must be marked as ready first.`],
    };
    const [code, msg] = map[cur] ?? ["CONFLICT", "This order can't be changed."];
    return new HttpError(409, code, msg, { status: cur });
  };

  if (action === "cancel" && !user.canCancel) {
    throw new HttpError(403, "FORBIDDEN", "Your role can't cancel orders. Ask a manager.");
  }
  const rules = {
    ready: { from: ["preparing"], set: { status: "ready", readyAt: now, readyByName: user.name } },
    cancel: { from: ["preparing", "ready"], set: { status: "cancelled", cancelledAt: now } },
    complete: { from: ["ready"], set: { status: "completed", completedAt: now } },
  } as const;
  const rule = rules[action];
  const updated = await db
    .updateTable("orders")
    .set(rule.set)
    .where("id", "=", id)
    .where("tenantId", "=", tenantId)
    .where("status", "in", [...rule.from])
    .returningAll()
    .executeTakeFirst();
  if (!updated) {
    const cur = await db.selectFrom("orders").select("status").where("id", "=", id).executeTakeFirst();
    throw fail(cur?.status ?? o.status);
  }
  const verbs = { ready: "marked as ready", cancel: "cancelled", complete: "marked as collected" } as const;
  await logEvent(updated, action === "cancel" ? "cancelled" : action === "complete" ? "completed" : "ready", `${user.name} ${verbs[action]} ${updated.posNumber}`, user.name);
  if (action === "ready") after(() => notifyReady(updated.id));
  return toOrderDTO(updated, branch.name);
}

export async function listActivity(user: SessionUser, branchId?: number, limit = 12): Promise<ActivityDTO[]> {
  const tenantId = tenantOf(user);
  const allowed = await accessibleBranches(user);
  const names = new Map(allowed.map((b) => [b.id, b.name]));
  let ids = allowed.map((b) => b.id);
  if (branchId) {
    if (!names.has(branchId)) throw new HttpError(403, "BRANCH_FORBIDDEN", "You don't have access to this branch.");
    ids = [branchId];
  }
  if (!ids.length) return [];
  const rows = await db
    .selectFrom("orderEvents")
    .selectAll()
    .where("tenantId", "=", tenantId)
    .where("branchId", "in", ids)
    .orderBy("createdAt", "desc")
    .limit(limit)
    .execute();
  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    message: r.message,
    posNumber: r.posNumber,
    branchId: r.branchId,
    branchName: names.get(r.branchId) ?? "",
    actorName: r.actorName,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function listBranches(user: SessionUser): Promise<BranchDTO[]> {
  const tenantId = tenantOf(user);
  const bs = await accessibleBranches(user);
  const [ds, active, team] = await Promise.all([
    db.selectFrom("displays").selectAll().where("tenantId", "=", tenantId).execute(),
    db
      .selectFrom("orders")
      .select(["branchId", sql<number>`count(*)::int`.as("n")])
      .where("tenantId", "=", tenantId)
      .where("status", "in", ["preparing", "ready"])
      .groupBy("branchId")
      .execute(),
    db.selectFrom("users").selectAll().where("tenantId", "=", tenantId).where("role", "=", "employee").execute(),
  ]);
  return bs.map((b) => {
    const mine = ds.filter((d) => d.branchId === b.id && d.status !== "revoked");
    return {
      id: b.id,
      name: b.name,
      code: b.code,
      address: b.address,
      phone: b.phone,
      email: b.email,
      timezone: b.timezone,
      status: b.status as BranchDTO["status"],
      createdAt: b.createdAt.toISOString(),
      displaysTotal: mine.length,
      displaysOnline: mine.filter((d) => connectionOf(d.status, d.lastSeenAt) === "online").length,
      activeOrders: active.find((a) => a.branchId === b.id)?.n ?? 0,
      employeeCount: team.filter((u) => u.branchIds.includes(b.id) && u.status !== "deactivated").length,
    };
  });
}

export async function listDisplays(user: SessionUser): Promise<DisplayDTO[]> {
  const tenantId = tenantOf(user);
  const [rows, bs] = await Promise.all([
    db.selectFrom("displays").selectAll().where("tenantId", "=", tenantId).orderBy("id").execute(),
    db.selectFrom("branches").selectAll().where("tenantId", "=", tenantId).execute(),
  ]);
  const names = new Map(bs.map((b) => [b.id, b.name]));
  return rows.map((d) => toDisplayDTO(d, names.get(d.branchId) ?? ""));
}

export function toDisplayDTO(d: DisplayRow, branchName: string): DisplayDTO {
  return {
    id: d.id,
    name: d.name,
    branchId: d.branchId,
    branchName,
    status: d.status as DisplayDTO["status"],
    connection: connectionOf(d.status, d.lastSeenAt),
    lastSeenAt: iso(d.lastSeenAt),
    createdAt: d.createdAt.toISOString(),
  };
}
