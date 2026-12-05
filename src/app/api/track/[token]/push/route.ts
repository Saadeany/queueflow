import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { orders, pushSubscriptions } from "@/db/schema";
import { route, readJson, HttpError } from "@/lib/server/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ token: string }> };

const schema = z.union([
  z.object({
    subscription: z.object({
      endpoint: z.string().url().max(1000),
      keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }),
    }),
  }),
  z.object({ permission: z.literal("denied") }),
]);

export const POST = route(async (req, ctx: Ctx) => {
  const { token } = await ctx.params;
  const body = await readJson(req, schema);
  const [o] = await db.select().from(orders).where(eq(orders.trackToken, token)).limit(1);
  if (!o) throw new HttpError(404, "INVALID_LINK", "This tracking link isn't valid.");
  if ("permission" in body) {
    await db.update(orders).set({ notifyOutcome: "denied" }).where(and(eq(orders.id, o.id), isNull(orders.notifyOutcome)));
    return { ok: true };
  }
  if (o.status !== "preparing") throw new HttpError(409, "NOT_PENDING", "Notifications are only available while your order is being prepared.");
  const { endpoint, keys } = body.subscription;
  await db
    .insert(pushSubscriptions)
    .values({ orderId: o.id, endpoint, p256dh: keys.p256dh, auth: keys.auth })
    .onConflictDoNothing();
  return { ok: true };
});
