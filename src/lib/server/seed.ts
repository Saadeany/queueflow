import crypto from "node:crypto";
import { sql } from "kysely";
import { db } from "@/db";
import type { NewOrder, NewOrderEvent } from "@/db/types";
import { DEFAULT_SETTINGS } from "@/lib/types";
import { getEnv } from "./env";

// DEMO ONLY. Seeds an empty database when ENABLE_DEMO=true. With the flag off this module does nothing.
export const DEMO_PASSWORD = "queueflow-demo";
export const DEMO_DISPLAY_TOKENS = {
  downtown: "qfd_demo_downtown_counter",
  newcairo: "qfd_demo_newcairo_front",
} as const;

let seeded: Promise<void> | null = null;
export function ensureSeeded(): Promise<void> {
  if (!getEnv().ENABLE_DEMO) return Promise.resolve();
  if (!seeded) {
    seeded = run().catch((e) => {
      seeded = null;
      throw e;
    });
  }
  return seeded;
}

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cairoOffsetHours(d: Date) {
  const m = new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Cairo", timeZoneName: "shortOffset" })
    .format(d)
    .match(/GMT([+-]\d+)/);
  return m ? Number(m[1]) : 2;
}

const sha = (t: string) => crypto.createHash("sha256").update(t).digest("hex");
const tok = () => crypto.randomBytes(16).toString("base64url");

async function run() {
  // Imported lazily so password hashing is only loaded when seeding is needed.
  const { hashPassword } = await import("./auth");
  const pw = await hashPassword(DEMO_PASSWORD);
  await db.transaction().execute(async (trx) => {
    await sql`select pg_advisory_xact_lock(424242)`.execute(trx);
    const c = await trx.selectFrom("tenants").select(sql<number>`count(*)::int`.as("n")).executeTakeFirstOrThrow();
    if (c.n > 0) return;

    const now = Date.now();
    const min = (m: number) => new Date(now - m * 60_000);
    const tenant = await trx
      .insertInto("tenants")
      .values({ name: "The Daily Grind", slug: "the-daily-grind", settings: DEFAULT_SETTINGS })
      .returningAll()
      .executeTakeFirstOrThrow();
    const bs = await trx
      .insertInto("branches")
      .values([
        { tenantId: tenant.id, name: "Downtown", code: "A", address: "12 Tahrir Square, Downtown, Cairo", phone: "+20 2 2795 0012", email: "downtown@dailygrind.example" },
        { tenantId: tenant.id, name: "New Cairo", code: "B", address: "90th Street, Fifth Settlement, New Cairo", phone: "+20 2 2758 0090", email: "newcairo@dailygrind.example" },
        { tenantId: tenant.id, name: "Maadi", code: "C", address: "Road 9, Maadi, Cairo", phone: "+20 2 2520 0009", email: "maadi@dailygrind.example" },
      ])
      .returningAll()
      .execute();
    const [dt, nc, md] = bs;
    await trx
      .insertInto("users")
      .values([
        { tenantId: null, role: "super_admin", name: "Nadia Farouk", email: "admin@queueflow.io", passwordHash: pw, jobTitle: "Platform admin" },
        { tenantId: tenant.id, role: "owner", name: "Layla Hassan", email: "owner@dailygrind.example", passwordHash: pw, jobTitle: "Owner", branchIds: bs.map((b) => b.id) },
        { tenantId: tenant.id, role: "employee", name: "Ahmed", email: "ahmed@dailygrind.example", passwordHash: pw, jobTitle: "Manager", branchIds: bs.map((b) => b.id), lastLoginAt: min(95) },
        { tenantId: tenant.id, role: "employee", name: "Sara", email: "sara@dailygrind.example", passwordHash: pw, jobTitle: "Cashier", branchIds: [dt.id], lastLoginAt: min(20) },
        { tenantId: tenant.id, role: "employee", name: "Omar", email: "omar@dailygrind.example", passwordHash: pw, jobTitle: "Employee", branchIds: [nc.id], lastLoginAt: min(140) },
        { tenantId: tenant.id, role: "employee", name: "Youssef Adel", email: "youssef@dailygrind.example", passwordHash: null, jobTitle: "Cashier", branchIds: [md.id], status: "invited", invitedAt: min(60 * 30) },
      ])
      .execute();
    await trx
      .insertInto("displays")
      .values([
        { tenantId: tenant.id, branchId: dt.id, name: "Counter Display", tokenHash: sha(DEMO_DISPLAY_TOKENS.downtown), status: "active", lastSeenAt: min(45) },
        { tenantId: tenant.id, branchId: dt.id, name: "Window Display", tokenHash: sha(tok()), status: "active", lastSeenAt: min(60 * 52) },
        { tenantId: tenant.id, branchId: nc.id, name: "Front Display", tokenHash: sha(DEMO_DISPLAY_TOKENS.newcairo), status: "active", lastSeenAt: min(60) },
      ])
      .execute();

    // Live orders (consistent across employee, owner, display and customer views)
    const live = [
      { b: dt, pos: "A-1045", status: "cancelled", at: 26, by: "Sara", ready: null as number | null, cancelled: 24 as number | null },
      { b: dt, pos: "A-1046", status: "preparing", at: 6, by: "Sara", ready: null, cancelled: null },
      { b: dt, pos: "A-1047", status: "ready", at: 11, by: "Sara", ready: 2, cancelled: null },
      { b: dt, pos: "A-1048", status: "preparing", at: 2.5, by: "Sara", ready: null, cancelled: null },
      { b: nc, pos: "B-2031", status: "preparing", at: 4, by: "Omar", ready: null, cancelled: null },
    ];
    const liveRows = await trx
      .insertInto("orders")
      .values(
        live.map((o) => ({
          tenantId: tenant.id,
          branchId: o.b.id,
          posNumber: o.pos,
          trackToken: tok(),
          status: o.status,
          createdByName: o.by,
          readyByName: o.ready !== null ? "Ahmed" : null,
          notifyOutcome: o.pos === "A-1047" ? "delivered" : null,
          createdAt: min(o.at),
          readyAt: o.ready !== null ? min(o.ready) : null,
          cancelledAt: o.cancelled !== null ? min(o.cancelled) : null,
        })),
      )
      .returningAll()
      .execute();
    const events: NewOrderEvent[] = liveRows.flatMap((o, i) => {
      const l = live[i];
      const ev: NewOrderEvent[] = [
        { tenantId: tenant.id, branchId: o.branchId, orderId: o.id, posNumber: o.posNumber, type: "created", message: `${l.by} created order ${o.posNumber}`, actorName: l.by, createdAt: o.createdAt },
      ];
      if (o.readyAt) ev.push({ tenantId: tenant.id, branchId: o.branchId, orderId: o.id, posNumber: o.posNumber, type: "ready", message: `Ahmed marked ${o.posNumber} as ready`, actorName: "Ahmed", createdAt: o.readyAt });
      if (o.cancelledAt) ev.push({ tenantId: tenant.id, branchId: o.branchId, orderId: o.id, posNumber: o.posNumber, type: "cancelled", message: `${l.by} cancelled order ${o.posNumber}`, actorName: l.by, createdAt: o.cancelledAt });
      return ev;
    });
    await trx.insertInto("orderEvents").values(events).execute();

    // Historical orders for analytics (14 days)
    const rand = rng(20260101);
    const cfg = [
      { b: dt, start: 100, range: [48, 72] },
      { b: nc, start: 1000, range: [30, 46] },
      { b: md, start: 300, range: [16, 30] },
    ];
    const hourWeights: Record<number, number> = { 7: 3, 8: 9, 9: 8, 10: 5, 11: 5, 12: 9, 13: 8, 14: 4, 15: 3, 16: 4, 17: 5, 18: 4, 19: 3, 20: 2 };
    const hours = Object.entries(hourWeights).flatMap(([h, w]) => Array(w).fill(Number(h)));
    const staff = ["Sara", "Ahmed", "Omar"];
    const rows: NewOrder[] = [];
    const base = new Date(now);
    base.setUTCHours(0, 0, 0, 0);
    for (const { b, start, range } of cfg) {
      let n = start;
      for (let d = 13; d >= 0; d--) {
        const day = new Date(base.getTime() - d * 86_400_000);
        const off = cairoOffsetHours(day);
        const weekend = [5, 6].includes(day.getUTCDay());
        const perDay = Math.round((range[0] + rand() * (range[1] - range[0])) * (weekend ? 0.8 : 1) * (1 + (13 - d) * 0.012));
        for (let i = 0; i < perDay; i++) {
          const hour = hours[Math.floor(rand() * hours.length)];
          const created = new Date(day.getTime() + (hour - off) * 3_600_000 + Math.floor(rand() * 3600) * 1000);
          if (created.getTime() > now - 40 * 60_000) continue;
          const rush = hour === 8 || hour === 12 ? 60 + rand() * 120 : 0;
          const prep = Math.round(150 + rand() * 240 + rush + (rand() < 0.05 ? 300 : 0) + (b === md ? 40 : 0));
          const cancelled = rand() < 0.04;
          const ready = new Date(created.getTime() + prep * 1000);
          const r = rand();
          rows.push({
            tenantId: tenant.id,
            branchId: b.id,
            posNumber: `${b.code}-${String(n++).padStart(4, "0")}`,
            trackToken: tok(),
            status: cancelled ? "cancelled" : "completed",
            createdByName: staff[Math.floor(rand() * staff.length)],
            readyByName: cancelled ? null : staff[Math.floor(rand() * staff.length)],
            notifyOutcome: cancelled ? null : r < 0.52 ? "delivered" : r < 0.6 ? "failed" : r < 0.64 ? "expired" : r < 0.93 ? "not_enabled" : "denied",
            createdAt: created,
            readyAt: cancelled ? null : ready,
            completedAt: cancelled ? null : new Date(ready.getTime() + (90 + rand() * 240) * 1000),
            cancelledAt: cancelled ? new Date(created.getTime() + 120_000) : null,
          });
        }
      }
    }
    for (let i = 0; i < rows.length; i += 400) {
      await trx.insertInto("orders").values(rows.slice(i, i + 400)).execute();
    }
  });
}
