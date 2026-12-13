import { z } from "zod";
import { db } from "@/db";
import { route, readJson, HttpError } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";
import { isAllowedPushEndpoint } from "@/lib/server/push-endpoint";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ token: string }> };

const MAX_SUBSCRIPTIONS_PER_ORDER = 5;
const B64URL = /^[A-Za-z0-9_-]+$/;

const schema = z.union([
  z.object({
    subscription: z.object({
      endpoint: z.string().url().max(1000).refine(isAllowedPushEndpoint, "Unsupported push service."),
      keys: z.object({
        p256dh: z.string().regex(B64URL, "Invalid key.").max(200),
        auth: z.string().regex(B64URL, "Invalid key.").max(100),
      }),
    }),
  }),
  z.object({ permission: z.literal("denied") }),
]);

export const POST = route(async (req, ctx: Ctx) => {
  const { token } = await ctx.params;
  if (!/^[A-Za-z0-9_-]{10,64}$/.test(token)) throw new HttpError(404, "INVALID_LINK", "This tracking link isn't valid.");
  await rateLimit("push", token, 10, 60);
  const body = await readJson(req, schema);
  const o = await db.selectFrom("orders").selectAll().where("trackToken", "=", token).executeTakeFirst();
  if (!o) throw new HttpError(404, "INVALID_LINK", "This tracking link isn't valid.");
  if ("permission" in body) {
    await db.updateTable("orders").set({ notifyOutcome: "denied" }).where("id", "=", o.id).where("notifyOutcome", "is", null).execute();
    return { ok: true };
  }
  if (o.status !== "preparing") throw new HttpError(409, "NOT_PENDING", "Notifications are only available while your order is being prepared.");
  const { endpoint, keys } = body.subscription;
  const existing = await db.selectFrom("pushSubscriptions").select("endpoint").where("orderId", "=", o.id).execute();
  if (!existing.some((s) => s.endpoint === endpoint) && existing.length >= MAX_SUBSCRIPTIONS_PER_ORDER) {
    throw new HttpError(409, "LIMIT", "Too many devices are already subscribed to this order.");
  }
  await db
    .insertInto("pushSubscriptions")
    .values({ orderId: o.id, endpoint, p256dh: keys.p256dh, auth: keys.auth })
    .onConflict((oc) => oc.columns(["orderId", "endpoint"]).doNothing())
    .execute();
  return { ok: true };
});
