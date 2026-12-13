import { z } from "zod";
import { db } from "@/db";
import type { UserRow } from "@/db/types";
import { route, readJson, HttpError } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { tenantOf } from "@/lib/server/orders";
import { isUniqueViolation } from "@/lib/server/db-errors";
import { issueEmployeeInvitation } from "@/lib/server/accounts";
import { rateLimit } from "@/lib/server/rate-limit";
import type { Role, TeamMemberDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

function toMember(u: UserRow): TeamMemberDTO {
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
  const rows = await db.selectFrom("users").selectAll().where("tenantId", "=", tenantOf(user)).orderBy("id").execute();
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
  await rateLimit("invite", String(user.id), 30, 3600); // limits email abuse
  const body = await readJson(req, schema);
  const branchIds = [...new Set(body.branchIds)];
  const valid = await db.selectFrom("branches").select("id").where("tenantId", "=", tenantId).where("id", "in", branchIds).execute();
  if (valid.length !== branchIds.length) throw new HttpError(422, "VALIDATION", "One or more branches are invalid.");
  let u: UserRow;
  try {
    u = await db
      .insertInto("users")
      .values({ name: body.name, email: body.email, jobTitle: body.jobTitle, branchIds, tenantId, role: "employee", status: "invited" })
      .returningAll()
      .executeTakeFirstOrThrow();
  } catch (e) {
    if (isUniqueViolation(e)) throw new HttpError(409, "EMAIL_TAKEN", "A user with this email already exists.");
    throw e;
  }
  const { emailSent } = await issueEmployeeInvitation({ userId: u.id, tenantId, invitedById: user.id, invitedByName: user.name });
  return Response.json({ member: toMember(u), emailSent }, { status: 201 });
});
