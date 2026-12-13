import { z } from "zod";
import { sql } from "kysely";
import { db } from "@/db";
import { route, readJson, HttpError } from "@/lib/server/http";
import { verifyPassword, burnPasswordCheck, setSessionCookie, homeFor } from "@/lib/server/auth";
import { clientIp, rateLimit } from "@/lib/server/rate-limit";
import type { Role } from "@/lib/types";

export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password.").max(200),
});

export const POST = route(async (req) => {
  const ip = clientIp(req);
  if (ip) await rateLimit("login:ip", ip, 40, 15 * 60);
  const { email, password } = await readJson(req, schema);
  await rateLimit("login:email", email, 8, 15 * 60);

  const u = await db.selectFrom("users").selectAll().where(sql<string>`lower(email)`, "=", email).executeTakeFirst();
  let ok = false;
  if (u) ok = await verifyPassword(password, u.passwordHash);
  else await burnPasswordCheck(password);
  if (!u || !ok) throw new HttpError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");

  if (u.status === "deactivated") throw new HttpError(403, "DEACTIVATED", "This account has been deactivated. Contact your manager.");
  if (u.status !== "active") throw new HttpError(403, "NOT_ACTIVE", "This account hasn't been activated yet. Open the invitation link from your email.");
  if (u.tenantId) {
    const t = await db.selectFrom("tenants").select("status").where("id", "=", u.tenantId).executeTakeFirst();
    if (t?.status !== "active") throw new HttpError(403, "TENANT_SUSPENDED", "This business account is suspended. Contact QueueFlow support.");
  }
  await db.updateTable("users").set({ lastLoginAt: new Date() }).where("id", "=", u.id).execute();
  await setSessionCookie(u.id, u.sessionVersion);
  return { redirect: homeFor(u.role as Role) };
});
