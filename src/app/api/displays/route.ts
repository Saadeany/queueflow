import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { displays, branches } from "@/db/schema";
import { route, readJson, HttpError } from "@/lib/server/http";
import { requireUser, hashToken, randomToken } from "@/lib/server/auth";
import { listDisplays, tenantOf, toDisplayDTO } from "@/lib/server/orders";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const user = await requireUser(["owner"]);
  return { displays: await listDisplays(user) };
});

const schema = z.object({
  name: z.string().trim().min(2, "Name the device so staff can recognise it.").max(60),
  branchId: z.number().int().positive("Choose a branch."),
});

export const POST = route(async (req) => {
  const user = await requireUser(["owner"]);
  const tenantId = tenantOf(user);
  const body = await readJson(req, schema);
  const [b] = await db.select().from(branches).where(and(eq(branches.id, body.branchId), eq(branches.tenantId, tenantId))).limit(1);
  if (!b) throw new HttpError(404, "NOT_FOUND", "Branch not found.");
  const token = `qfd_${randomToken(24)}`;
  const [d] = await db
    .insert(displays)
    .values({ tenantId, branchId: b.id, name: body.name, tokenHash: hashToken(token) })
    .returning();
  // The credential is returned exactly once; only its hash is stored.
  return Response.json({ display: toDisplayDTO(d, b.name), token }, { status: 201 });
});
