import { z } from "zod";
import { db } from "@/db";
import { branches } from "@/db/schema";
import { route, readJson } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { listBranches, tenantOf } from "@/lib/server/orders";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const user = await requireUser(["owner", "employee"]);
  return { branches: await listBranches(user) };
});

const branchSchema = z.object({
  name: z.string().trim().min(2, "Branch name must be at least 2 characters.").max(60),
  code: z.string().trim().min(1, "Enter a short code.").max(4, "Code can be up to 4 characters.").toUpperCase(),
  address: z.string().trim().max(200).default(""),
  phone: z.string().trim().max(40).default(""),
  email: z.union([z.literal(""), z.string().trim().email("Enter a valid email address.")]).default(""),
  timezone: z.string().trim().min(1).default("Africa/Cairo"),
});

export const POST = route(async (req) => {
  const user = await requireUser(["owner"]);
  const body = await readJson(req, branchSchema);
  const [b] = await db.insert(branches).values({ ...body, tenantId: tenantOf(user) }).returning();
  return Response.json({ id: b.id }, { status: 201 });
});
