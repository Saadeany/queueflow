import { z } from "zod";
import { db } from "@/db";
import type { DisplayUpdate } from "@/db/types";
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
  const d = await db.selectFrom("displays").selectAll().where("id", "=", id).where("tenantId", "=", tenantId).executeTakeFirst();
  if (!d) throw new HttpError(404, "NOT_FOUND", "Display not found.");
  if (d.status === "revoked" && body.action !== undefined) throw new HttpError(409, "REVOKED", "This device has already been revoked.");
  const patch: DisplayUpdate = {};
  if (body.name) patch.name = body.name;
  if (body.branchId) {
    const b = await db.selectFrom("branches").select("id").where("id", "=", body.branchId).where("tenantId", "=", tenantId).executeTakeFirst();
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
  const u = Object.keys(patch).length
    ? await db.updateTable("displays").set(patch).where("id", "=", id).returningAll().executeTakeFirstOrThrow()
    : d;
  const b = await db.selectFrom("branches").select("name").where("id", "=", u.branchId).executeTakeFirst();
  return { display: toDisplayDTO(u, b?.name ?? ""), token };
});
