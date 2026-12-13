import { db } from "@/db";
import { route, HttpError } from "@/lib/server/http";
import { hashToken } from "@/lib/server/auth";
import { rateLimit } from "@/lib/server/rate-limit";
import { DEFAULT_SETTINGS, type DisplayStateDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

// Public endpoint authenticated only by a revocable device credential (header, never the URL query).
export const GET = route(async (req) => {
  const token = req.headers.get("x-device-token");
  if (!token) throw new HttpError(404, "INVALID_DEVICE", "This display link isn't valid.");
  const tokenHash = hashToken(token);
  await rateLimit("display", tokenHash.slice(0, 24), 180, 60);
  const d = await db.selectFrom("displays").selectAll().where("tokenHash", "=", tokenHash).executeTakeFirst();
  if (!d) throw new HttpError(404, "INVALID_DEVICE", "This display link isn't valid.");
  if (d.status === "revoked") throw new HttpError(403, "REVOKED", "This device was revoked.");
  // Guarded update: a revoke that lands between the check above and this write must not be undone.
  const touched = await db
    .updateTable("displays")
    .set({ lastSeenAt: new Date(), status: "active" })
    .where("id", "=", d.id)
    .where("status", "<>", "revoked")
    .executeTakeFirst();
  if (Number(touched.numUpdatedRows) === 0) throw new HttpError(403, "REVOKED", "This device was revoked.");
  const [b, t, latest] = await Promise.all([
    db.selectFrom("branches").selectAll().where("id", "=", d.branchId).executeTakeFirst(),
    db.selectFrom("tenants").selectAll().where("id", "=", d.tenantId).executeTakeFirst(),
    db.selectFrom("orders").selectAll().where("branchId", "=", d.branchId).orderBy("createdAt", "desc").limit(1).executeTakeFirst(),
  ]);
  const settings = { ...DEFAULT_SETTINGS, ...(t?.settings ?? {}) };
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
