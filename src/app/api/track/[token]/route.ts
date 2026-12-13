import { db } from "@/db";
import { route, HttpError } from "@/lib/server/http";
import { clientIp, rateLimit } from "@/lib/server/rate-limit";
import { DEFAULT_SETTINGS, type TrackDTO, type TrackState } from "@/lib/types";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ token: string }> };

// Public, opaque-token endpoint: never returns internal ids or private shop data.
export const GET = route(async (req, ctx: Ctx) => {
  const { token } = await ctx.params;
  if (!/^[A-Za-z0-9_-]{10,64}$/.test(token)) throw new HttpError(404, "INVALID_LINK", "This tracking link isn't valid.");
  const ip = clientIp(req);
  if (ip) await rateLimit("track:ip", ip, 600, 60);
  await rateLimit("track", token, 90, 60);
  const o = await db.selectFrom("orders").selectAll().where("trackToken", "=", token).executeTakeFirst();
  if (!o) throw new HttpError(404, "INVALID_LINK", "This tracking link isn't valid.");
  const [b, t] = await Promise.all([
    db.selectFrom("branches").select("name").where("id", "=", o.branchId).executeTakeFirst(),
    db.selectFrom("tenants").selectAll().where("id", "=", o.tenantId).executeTakeFirst(),
  ]);
  const s = { ...DEFAULT_SETTINGS, ...(t?.settings ?? {}) };
  let state: TrackState = o.status as TrackState;
  const age = Date.now() - o.createdAt.getTime();
  if ((state === "preparing" || state === "ready") && age > s.trackingExpiryHours * 3600_000) state = "expired";
  const dto: TrackDTO = {
    state,
    posNumber: o.posNumber,
    businessName: t?.name ?? "",
    brandColor: s.brandColor,
    tagline: s.tagline,
    branchName: b?.name ?? "",
    pickupInstructions: s.pickupInstructions,
    createdAt: o.createdAt.toISOString(),
    readyAt: o.readyAt?.toISOString() ?? null,
    vibrate: s.vibrate,
  };
  return Response.json(dto, { headers: { "Cache-Control": "no-store" } });
});
