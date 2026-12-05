import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { branches } from "@/db/schema";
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
  const [b] = await db
    .update(branches)
    .set(body)
    .where(and(eq(branches.id, id), eq(branches.tenantId, tenantOf(user))))
    .returning();
  if (!b) throw new HttpError(404, "NOT_FOUND", "Branch not found.");
  return { ok: true };
});
