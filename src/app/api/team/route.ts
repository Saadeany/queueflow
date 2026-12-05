import { z } from "zod";
import { eq, and, inArray } from "drizzle-orm";
import { db } from "@/db";
import { users, branches } from "@/db/schema";
import { route, readJson, HttpError } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { tenantOf } from "@/lib/server/orders";
import type { Role, TeamMemberDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

function toMember(u: typeof users.$inferSelect): TeamMemberDTO {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role as Role,
    jobTitle: u.role === "owner" ? "Owner" : u.jobTitle,
    branchIds: u.branchIds,
    status: u.status as TeamMemberDTO["status"],
    lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
    invitedAt: u.invitedAt.toISOString(),
  };
}

export const GET = route(async () => {
  const user = await requireUser(["owner"]);
  const rows = await db.select().from(users).where(eq(users.tenantId, tenantOf(user))).orderBy(users.id);
  return { team: rows.map(toMember) };
});

const schema = z.object({
  name: z.string().trim().min(2, "Enter the employee's name.").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  jobTitle: z.enum(["Manager", "Cashier", "Employee"]),
  branchIds: z.array(z.number().int()).min(1, "Choose at least one branch."),
});

export const POST = route(async (req) => {
  const user = await requireUser(["owner"]);
  const tenantId = tenantOf(user);
  const body = await readJson(req, schema);
  const valid = await db.select({ id: branches.id }).from(branches).where(and(eq(branches.tenantId, tenantId), inArray(branches.id, body.branchIds)));
  if (valid.length !== body.branchIds.length) throw new HttpError(422, "VALIDATION", "One or more branches are invalid.");
  const exists = await db.select({ id: users.id }).from(users).where(eq(users.email, body.email)).limit(1);
  if (exists[0]) throw new HttpError(409, "EMAIL_TAKEN", "A user with this email already exists.");
  const [u] = await db.insert(users).values({ ...body, tenantId, role: "employee", status: "invited" }).returning();
  return Response.json({ member: toMember(u) }, { status: 201 });
});
