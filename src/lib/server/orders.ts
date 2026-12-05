import { after } from "next/server";
import { and, desc, eq, gte, lte, inArray, ilike, sql } from "drizzle-orm";
import { db } from "@/db";
import { branches, orders, orderEvents, displays, users } from "@/db/schema";
import type { ActivityDTO, BranchDTO, DisplayConnection, DisplayDTO, OrderDTO, OrderStatus, SessionUser } from "@/lib/types";
import { HttpError } from "./http";
import { randomToken } from "./auth";
import { notifyReady } from "./push";

type BranchRow = typeof branches.$inferSelect;

export function tenantOf(user: SessionUser) {
  if (!user.tenantId) throw new HttpError(403, "FORBIDDEN", "This account is not linked to a business.");
  return user.tenantId;
}

export async function accessibleBranches(user: SessionUser): Promise<BranchRow[]> {
  const tenantId = tenantOf(user);
  const all = await db.select().from(branches).where(eq(branches.tenantId, tenantId)).orderBy(branches.id);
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

export function toOrderDTO(
  o: typeof orders.$inferSelect,
  branchName: string,
  subscribers = 0,
): OrderDTO {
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

const subCount = sql<number>`(select count(*)::int from push_subscriptions p where p.order_id = ${orders.id})`;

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
  const conds = [eq(orders.tenantId, tenantId), inArray(orders.branchId, ids)];
  if (query.statuses?.length) conds.push(inArray(orders.status, query.statuses));
  if (query.from) conds.push(gte(orders.createdAt, query.from));
  if (query.to) conds.push(lte(orders.createdAt, query.to));
  if (query.q) conds.push(ilike(orders.posNumber, `%${query.q.replace(/[%_]/g, "")}%`));
  const rows = await db
    .select({ o: orders, subs: subCount })
    .from(orders)
    .where(and(...conds))
    .orderBy(desc(orders.createdAt))
    .limit(query.limit ?? 200);
  return rows.map((r) => toOrderDTO(r.o, names.get(r.o.branchId) ?? "", r.subs));
}

async function logEvent(o: typeof orders.$inferSelect, type: string, message: string, actor: string) {
  await db.insert(orderEvents).values({
    tenantId: o.tenantId,
    branchId: o.branchId,
    orderId: o.id,
    posNumber: o.posNumber,
    type,
    message,
    actorName: actor,
  });
}

export async function createOrder(user: SessionUser, branchId: number, posNumberRaw: string): Promise<OrderDTO> {
  const branch = await assertBranch(user, branchId);
  if (branch.status !== "active") throw new HttpError(409, "BRANCH_INACTIVE", "This branch is inactive.");
  const posNumber = posNumberRaw.trim().toUpperCase();
  const dupe = await db
    .select()
    .from(orders)
    .where(
      and(eq(orders.branchId, branchId), eq(orders.posNumber, posNumber), inArray(orders.status, ["preparing", "ready"])),
    )
    .limit(1);
  if (dupe[0]) {
    throw new HttpError(409, "DUPLICATE_ACTIVE", `Order ${posNumber} is already active at ${branch.name}.`, {
      existingId: dupe[0].id,
      status: dupe[0].status,
    });
  }
  const [o] = await db
    .insert(orders)
    .values({
      tenantId: branch.tenantId,
      branchId,
      posNumber,
      trackToken: randomToken(16),
      createdByName: user.name,
    })
    .returning();
  await logEvent(o, "created", `${user.name} created order ${posNumber}`, user.name);
  return toOrderDTO(o, branch.name);
}

export async function transitionOrder(
  user: SessionUser,
  id: number,
  action: "ready" | "cancel" | "complete",
): Promise<OrderDTO> {
  const tenantId = tenantOf(user);
  const [o] = await db.select().from(orders).where(and(eq(orders.id, id), eq(orders.tenantId, tenantId))).limit(1);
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
  const [updated] = await db
    .update(orders)
    .set(rule.set)
    .where(and(eq(orders.id, id), inArray(orders.status, [...rule.from])))
    .returning();
  if (!updated) {
    const [cur] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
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
    .select()
    .from(orderEvents)
    .where(and(eq(orderEvents.tenantId, tenantId), inArray(orderEvents.branchId, ids)))
    .orderBy(desc(orderEvents.createdAt))
    .limit(limit);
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
    db.select().from(displays).where(eq(displays.tenantId, tenantId)),
    db
      .select({ branchId: orders.branchId, n: sql<number>`count(*)::int` })
      .from(orders)
      .where(and(eq(orders.tenantId, tenantId), inArray(orders.status, ["preparing", "ready"])))
      .groupBy(orders.branchId),
    db.select().from(users).where(and(eq(users.tenantId, tenantId), eq(users.role, "employee"))),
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
    db.select().from(displays).where(eq(displays.tenantId, tenantId)).orderBy(displays.id),
    db.select().from(branches).where(eq(branches.tenantId, tenantId)),
  ]);
  const names = new Map(bs.map((b) => [b.id, b.name]));
  return rows.map((d) => toDisplayDTO(d, names.get(d.branchId) ?? ""));
}

export function toDisplayDTO(d: typeof displays.$inferSelect, branchName: string): DisplayDTO {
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
