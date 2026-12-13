import { z } from "zod";
import { db } from "@/db";
import { route, readJson, idParam, HttpError, type IdCtx } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { tenantOf } from "@/lib/server/orders";

export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().trim().min(2, "Branch name must be at least 2 characters.").max(60).optional(),
  code: z.string().trim().min(1).max(4).toUpperCase().optional(),
  address: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(40).optional(),
  email: z.union([z.literal(""), z.string().trim().email("Enter a valid email address.")]).optional(),
  timezone: z.string().trim().min(1).optional(),
  status: z.enum(["active", "inactive"]).optional(),
});

export const PATCH = route(async (req, ctx: IdCtx) => {
  const user = await requireUser(["owner"]);
  const id = await idParam(ctx);
  const body = await readJson(req, schema);
  if (!Object.keys(body).length) throw new HttpError(422, "VALIDATION", "Nothing to update.");
  const b = await db
    .updateTable("branches")
    .set(body)
    .where("id", "=", id)
    .where("tenantId", "=", tenantOf(user))
    .returning("id")
    .executeTakeFirst();
  if (!b) throw new HttpError(404, "NOT_FOUND", "Branch not found.");
  return { ok: true };
});
