import * as webpush from "web-push";
import { db } from "@/db";
import { errorFields, log } from "./log";
import { DEFAULT_SETTINGS, type NotifyOutcome } from "@/lib/types";

async function readVapid() {
  const row = await db.selectFrom("kv").select("value").where("key", "=", "vapid").executeTakeFirst();
  return row ? (JSON.parse(row.value) as { publicKey: string; privateKey: string }) : null;
}

async function vapidKeys() {
  const existing = await readVapid();
  if (existing) return existing;
  const keys = webpush.generateVAPIDKeys();
  await db
    .insertInto("kv")
    .values({ key: "vapid", value: JSON.stringify(keys) })
    .onConflict((oc) => oc.column("key").doNothing())
    .execute();
  return (await readVapid())!;
}

export async function getPublicKey() {
  return (await vapidKeys()).publicKey;
}

function withTimeout<T>(p: Promise<T>, ms: number) {
  return Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
}

/** Sends the "ready" web push for an order and records the real outcome. */
export async function notifyReady(orderId: number) {
  try {
    const o = await db.selectFrom("orders").selectAll().where("id", "=", orderId).executeTakeFirst();
    if (!o) return;
    const t = await db.selectFrom("tenants").selectAll().where("id", "=", o.tenantId).executeTakeFirst();
    const b = await db.selectFrom("branches").selectAll().where("id", "=", o.branchId).executeTakeFirst();
    const settings = { ...DEFAULT_SETTINGS, ...(t?.settings ?? {}) };
    const subs = await db.selectFrom("pushSubscriptions").selectAll().where("orderId", "=", orderId).execute();
    let outcome: NotifyOutcome = o.notifyOutcome === "denied" ? "denied" : "not_enabled";
    if (subs.length && settings.notifyOnReady) {
      const keys = await vapidKeys();
      webpush.setVapidDetails("mailto:support@queueflow.example", keys.publicKey, keys.privateKey);
      const fill = (s: string) => s.replace("{order}", o.posNumber).replace("{branch}", b?.name ?? "the shop");
      const payload = JSON.stringify({
        title: fill(settings.notifyTitle),
        body: fill(settings.notifyBody),
        url: `/track/${o.trackToken}`,
        vibrate: settings.vibrate,
        tag: `order-${o.id}`,
      });
      const results = await Promise.all(
        subs.map(async (s) => {
          try {
            await withTimeout(
              webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600 }),
              6000,
            );
            return "delivered" as const;
          } catch (e) {
            const code = (e as { statusCode?: number }).statusCode;
            if (code === 404 || code === 410) {
              await db.deleteFrom("pushSubscriptions").where("id", "=", s.id).execute();
              return "expired" as const;
            }
            return "failed" as const;
          }
        }),
      );
      outcome = results.includes("delivered") ? "delivered" : results.includes("expired") ? "expired" : "failed";
    }
    await db.updateTable("orders").set({ notifyOutcome: outcome }).where("id", "=", orderId).execute();
    await db
      .insertInto("orderEvents")
      .values({
        tenantId: o.tenantId,
        branchId: o.branchId,
        orderId: o.id,
        posNumber: o.posNumber,
        type: "notification",
        message:
          outcome === "delivered"
            ? `Push notification delivered for ${o.posNumber}`
            : outcome === "not_enabled"
              ? `No push notification sent for ${o.posNumber} (customer did not opt in)`
              : `Push notification for ${o.posNumber}: ${outcome}`,
        actorName: "QueueFlow",
      })
      .execute();
  } catch (e) {
    log.error("notifyReady failed", { orderId, ...errorFields(e) });
  }
}
