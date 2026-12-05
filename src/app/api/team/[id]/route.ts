import { z } from "zod";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { users, branches } from "@/db/schema";
import { route, readJson, idParam, HttpError, type IdCtx } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { tenantOf } from "@/lib/server/orders";

export const dynamic = "force-dynamic";

const schema = z.object({
  jobTitle: z.enum(["Manager", "Cashier", "Employee"]).optional(),
  branchIds: z.array(z.number().int()).min(1, "Choose at least one branch.").optional(),
  status: z.enum(["active", "deactivated"]).optional(),
  resend: z.boolean().optional(),
});

export const PATCH = route(async (req, ctx: IdCtx) => {
  const owner = await requireUser(["owner"]);
  const tenantId = tenantOf(owner);
  const id = await idParam(ctx);
  const body = await readJson(req, schema);
  const [target] = await db.select().from(users).where(and(eq(users.id, id), eq(users.tenantId, tenantId))).limit(1);
  if (!target) throw new HttpError(404, "NOT_FOUND", "Team member not found.");
  if (target.role !== "employee") throw new HttpError(403, "FORBIDDEN", "The business owner can't be modified here.");
  const patch: Partial<typeof users.$inferInsert> = {};
  if (body.jobTitle) patch.jobTitle = body.jobTitle;
  if (body.branchIds) {
    const valid = await db.select({ id: branches.id }).from(branches).where(and(eq(branches.tenantId, tenantId), inArray(branches.id, body.branchIds)));
    if (valid.length !== body.branchIds.length) throw new HttpError(422, "VALIDATION", "One or more branches are invalid.");
    patch.branchIds = body.branchIds;
  }
  if (body.status === "deactivated") patch.status = "deactivated";
  if (body.status === "active") patch.status = target.passwordHash ? "active" : "invited";
  if (body.resend) {
    if (target.status !== "invited") throw new HttpError(409, "NOT_INVITED", "This person has already joined.");
    patch.invitedAt = new Date();
  }
  if (Object.keys(patch).length) await db.update(users).set(patch).where(eq(users.id, id));
  return { ok: true };
});
