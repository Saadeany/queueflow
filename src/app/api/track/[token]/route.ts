import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orders, branches, tenants } from "@/db/schema";
import { route, HttpError } from "@/lib/server/http";
import { DEFAULT_SETTINGS, type TrackDTO, type TrackState } from "@/lib/types";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ token: string }> };

// Public, opaque-token endpoint: never returns internal ids or private shop data.
export const GET = route(async (_req, ctx: Ctx) => {
  const { token } = await ctx.params;
  if (!/^[A-Za-z0-9_-]{10,64}$/.test(token)) throw new HttpError(404, "INVALID_LINK", "This tracking link isn't valid.");
  const [o] = await db.select().from(orders).where(eq(orders.trackToken, token)).limit(1);
  if (!o) throw new HttpError(404, "INVALID_LINK", "This tracking link isn't valid.");
  const [[b], [t]] = await Promise.all([
    db.select().from(branches).where(eq(branches.id, o.branchId)).limit(1),
    db.select().from(tenants).where(eq(tenants.id, o.tenantId)).limit(1),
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
