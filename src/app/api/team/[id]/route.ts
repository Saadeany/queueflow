import { z } from "zod";
import { db } from "@/db";
import type { UserUpdate } from "@/db/types";
import { route, readJson, idParam, HttpError, type IdCtx } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { tenantOf } from "@/lib/server/orders";
import { issueEmployeeInvitation, revokeInvitations } from "@/lib/server/accounts";
import { rateLimit } from "@/lib/server/rate-limit";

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
  const target = await db.selectFrom("users").selectAll().where("id", "=", id).where("tenantId", "=", tenantId).executeTakeFirst();
  if (!target) throw new HttpError(404, "NOT_FOUND", "Team member not found.");
  if (target.role !== "employee") throw new HttpError(403, "FORBIDDEN", "The business owner can't be modified here.");
  const patch: UserUpdate = {};
  if (body.jobTitle) patch.jobTitle = body.jobTitle;
  if (body.branchIds) {
    const ids = [...new Set(body.branchIds)];
    const valid = await db.selectFrom("branches").select("id").where("tenantId", "=", tenantId).where("id", "in", ids).execute();
    if (valid.length !== ids.length) throw new HttpError(422, "VALIDATION", "One or more branches are invalid.");
    patch.branchIds = ids;
  }
  if (body.status === "deactivated") patch.status = "deactivated";
  if (body.status === "active") patch.status = target.passwordHash ? "active" : "invited";
  if (body.resend) {
    if (target.status !== "invited") throw new HttpError(409, "NOT_INVITED", "This person has already joined.");
    await rateLimit("resend", String(id), 10, 3600);
    patch.invitedAt = new Date();
  }
  if (Object.keys(patch).length) await db.updateTable("users").set(patch).where("id", "=", id).execute();
  if (body.status === "deactivated") await revokeInvitations(id); // their pending invitation links stop working
  let emailSent: boolean | undefined;
  if (body.resend) {
    ({ emailSent } = await issueEmployeeInvitation({ userId: id, tenantId, invitedById: owner.id, invitedByName: owner.name }));
  }
  return { ok: true, emailSent };
});
