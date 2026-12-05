import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { displays, branches, tenants, orders } from "@/db/schema";
import { route, HttpError } from "@/lib/server/http";
import { hashToken } from "@/lib/server/auth";
import { DEFAULT_SETTINGS, type DisplayStateDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

// Public endpoint authenticated only by a revocable device credential (header, never the URL query).
export const GET = route(async (req) => {
  const token = req.headers.get("x-device-token");
  if (!token) throw new HttpError(404, "INVALID_DEVICE", "This display link isn't valid.");
  const [d] = await db.select().from(displays).where(eq(displays.tokenHash, hashToken(token))).limit(1);
  if (!d) throw new HttpError(404, "INVALID_DEVICE", "This display link isn't valid.");
  if (d.status === "revoked") throw new HttpError(403, "REVOKED", "This device was revoked.");
  await db.update(displays).set({ lastSeenAt: new Date(), status: "active" }).where(eq(displays.id, d.id));
  const [[b], [t]] = await Promise.all([
    db.select().from(branches).where(eq(branches.id, d.branchId)).limit(1),
    db.select().from(tenants).where(eq(tenants.id, d.tenantId)).limit(1),
  ]);
  const settings = { ...DEFAULT_SETTINGS, ...(t?.settings ?? {}) };
  const [latest] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.branchId, d.branchId)))
    .orderBy(desc(orders.createdAt))
    .limit(1);
  const age = latest ? Date.now() - latest.createdAt.getTime() : Infinity;
  const showing = latest && (latest.status === "preparing" || latest.status === "ready") && age < settings.holdSeconds * 1000;
  const state: DisplayStateDTO = {
    mode: showing ? "order" : age < 12 * 3600_000 ? "waiting" : "welcome",
    deviceName: d.name,
    businessName: t?.name ?? "",
    brandColor: settings.brandColor,
    branchName: b?.name ?? "",
    current: showing ? { posNumber: latest.posNumber, trackToken: latest.trackToken, createdAt: latest.createdAt.toISOString() } : null,
    serverTime: new Date().toISOString(),
  };
  return Response.json(state, { headers: { "Cache-Control": "no-store" } });
});
