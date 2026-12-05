import * as webpush from "web-push";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { kv, orders, branches, tenants, pushSubscriptions, orderEvents } from "@/db/schema";
import { DEFAULT_SETTINGS, type NotifyOutcome } from "@/lib/types";

async function vapidKeys() {
  const [row] = await db.select().from(kv).where(eq(kv.key, "vapid")).limit(1);
  if (row) return JSON.parse(row.value) as { publicKey: string; privateKey: string };
  const keys = webpush.generateVAPIDKeys();
  await db.insert(kv).values({ key: "vapid", value: JSON.stringify(keys) }).onConflictDoNothing();
  const [again] = await db.select().from(kv).where(eq(kv.key, "vapid")).limit(1);
  return JSON.parse(again.value) as { publicKey: string; privateKey: string };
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
    const [o] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
    if (!o) return;
    const [t] = await db.select().from(tenants).where(eq(tenants.id, o.tenantId)).limit(1);
    const [b] = await db.select().from(branches).where(eq(branches.id, o.branchId)).limit(1);
    const settings = { ...DEFAULT_SETTINGS, ...(t?.settings ?? {}) };
    const subs = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.orderId, orderId));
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
              await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, s.id));
              return "expired" as const;
            }
            return "failed" as const;
          }
        }),
      );
      outcome = results.includes("delivered") ? "delivered" : results.includes("expired") ? "expired" : "failed";
    }
    await db.update(orders).set({ notifyOutcome: outcome }).where(eq(orders.id, orderId));
    await db.insert(orderEvents).values({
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
    });
  } catch (e) {
    console.error("notifyReady failed", e);
  }
}
