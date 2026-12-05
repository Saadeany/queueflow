import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, tenants } from "@/db/schema";
import { route, readJson, HttpError } from "@/lib/server/http";
import { verifyPassword, setSessionCookie, homeFor } from "@/lib/server/auth";
import type { Role } from "@/lib/types";

export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export const POST = route(async (req) => {
  const { email, password } = await readJson(req, schema);
  const [u] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!u || !verifyPassword(password, u.passwordHash)) {
    throw new HttpError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  }
  if (u.status === "deactivated") throw new HttpError(403, "DEACTIVATED", "This account has been deactivated. Contact your manager.");
  if (u.status !== "active") throw new HttpError(403, "NOT_ACTIVE", "This account hasn't been activated yet.");
  if (u.tenantId) {
    const [t] = await db.select().from(tenants).where(eq(tenants.id, u.tenantId)).limit(1);
    if (t?.status !== "active") throw new HttpError(403, "TENANT_SUSPENDED", "This business account is suspended. Contact QueueFlow support.");
  }
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, u.id));
  await setSessionCookie(u.id);
  return { redirect: homeFor(u.role as Role) };
});
