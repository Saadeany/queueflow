import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { displays, branches } from "@/db/schema";
import { route, readJson, idParam, HttpError, type IdCtx } from "@/lib/server/http";
import { requireUser, hashToken, randomToken } from "@/lib/server/auth";
import { tenantOf, toDisplayDTO } from "@/lib/server/orders";

export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  branchId: z.number().int().positive().optional(),
  action: z.enum(["revoke", "rotate"]).optional(),
});

export const PATCH = route(async (req, ctx: IdCtx) => {
  const user = await requireUser(["owner"]);
  const tenantId = tenantOf(user);
  const id = await idParam(ctx);
  const body = await readJson(req, schema);
  const [d] = await db.select().from(displays).where(and(eq(displays.id, id), eq(displays.tenantId, tenantId))).limit(1);
  if (!d) throw new HttpError(404, "NOT_FOUND", "Display not found.");
  if (d.status === "revoked" && body.action !== undefined) throw new HttpError(409, "REVOKED", "This device has already been revoked.");
  const patch: Partial<typeof displays.$inferInsert> = {};
  if (body.name) patch.name = body.name;
  if (body.branchId) {
    const [b] = await db.select().from(branches).where(and(eq(branches.id, body.branchId), eq(branches.tenantId, tenantId))).limit(1);
    if (!b) throw new HttpError(404, "NOT_FOUND", "Branch not found.");
    patch.branchId = b.id;
  }
  let token: string | undefined;
  if (body.action === "revoke") patch.status = "revoked";
  if (body.action === "rotate") {
    token = `qfd_${randomToken(24)}`;
    patch.tokenHash = hashToken(token);
    patch.status = "pending";
    patch.lastSeenAt = null;
  }
  const [u] = Object.keys(patch).length
    ? await db.update(displays).set(patch).where(eq(displays.id, id)).returning()
    : [d];
  const [b] = await db.select().from(branches).where(eq(branches.id, u.branchId)).limit(1);
  return { display: toDisplayDTO(u, b?.name ?? ""), token };
});
