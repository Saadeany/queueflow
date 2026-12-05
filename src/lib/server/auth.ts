import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, tenants } from "@/db/schema";
import type { Role, SessionUser, TenantSettings } from "@/lib/types";
import { DEFAULT_SETTINGS } from "@/lib/types";
import { HttpError } from "./http";

const COOKIE = "qf_session";
const MAX_AGE = 12 * 60 * 60;

function secret() {
  return process.env.SESSION_SECRET ?? "queueflow-demo-secret-change-in-production";
}
function sign(v: string) {
  return crypto.createHmac("sha256", secret()).update(v).digest("base64url");
}

export function hashToken(t: string) {
  return crypto.createHash("sha256").update(t).digest("hex");
}
export function randomToken(bytes = 16) {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function hashPassword(pw: string) {
  const salt = crypto.randomBytes(16).toString("hex");
  return `${salt}:${crypto.scryptSync(pw, salt, 32).toString("hex")}`;
}
export function verifyPassword(pw: string, stored: string | null) {
  if (!stored) return false;
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const a = Buffer.from(hash, "hex");
  const b = crypto.scryptSync(pw, salt, 32);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function setSessionCookie(uid: number) {
  const payload = Buffer.from(JSON.stringify({ uid, exp: Date.now() + MAX_AGE * 1000 })).toString("base64url");
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}
export async function clearSessionCookie() {
  (await cookies()).delete(COOKIE);
}

type SessionState =
  | { status: "ok"; user: SessionUser }
  | { status: "none" }
  | { status: "expired" };

export async function getSessionState(): Promise<SessionState> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return { status: "none" };
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return { status: "expired" };
  const expected = sign(payload);
  const ok =
    sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  if (!ok) return { status: "expired" };
  let data: { uid: number; exp: number };
  try {
    data = JSON.parse(Buffer.from(payload, "base64url").toString());
  } catch {
    return { status: "expired" };
  }
  if (!data.exp || data.exp < Date.now()) return { status: "expired" };
  const rows = await db
    .select({ u: users, t: tenants })
    .from(users)
    .leftJoin(tenants, eq(users.tenantId, tenants.id))
    .where(eq(users.id, data.uid))
    .limit(1);
  const row = rows[0];
  if (!row || row.u.status !== "active") return { status: "expired" };
  if (row.u.tenantId && row.t?.status !== "active") return { status: "expired" };
  const settings: TenantSettings = { ...DEFAULT_SETTINGS, ...(row.t?.settings ?? {}) };
  const manager = row.u.jobTitle === "Manager" || row.u.role === "owner";
  return {
    status: "ok",
    user: {
      id: row.u.id,
      name: row.u.name,
      email: row.u.email,
      role: row.u.role as Role,
      jobTitle: row.u.role === "owner" ? "Owner" : row.u.role === "super_admin" ? "Platform admin" : row.u.jobTitle,
      tenantId: row.u.tenantId,
      tenantName: row.t?.name ?? null,
      branchIds: row.u.branchIds,
      canViewHistory: manager || settings.allowEmployeeHistory,
      canCancel: manager || settings.allowEmployeeCancel,
    },
  };
}

/** For API routes: throws typed HTTP errors. */
export async function requireUser(roles?: Role[]): Promise<SessionUser> {
  const s = await getSessionState();
  if (s.status === "none") throw new HttpError(401, "UNAUTHENTICATED", "Please sign in to continue.");
  if (s.status === "expired") throw new HttpError(401, "SESSION_EXPIRED", "Your session has expired. Please sign in again.");
  if (roles && !roles.includes(s.user.role)) throw new HttpError(403, "FORBIDDEN", "You don't have permission to do that.");
  return s.user;
}

/** For server-rendered layouts: redirects instead of throwing. */
export async function requirePageUser(roles: Role[]): Promise<SessionUser> {
  const s = await getSessionState();
  if (s.status === "none") redirect("/login");
  if (s.status === "expired") redirect("/session-expired");
  if (!roles.includes(s.user.role)) redirect("/unauthorized");
  return s.user;
}

export function homeFor(role: Role) {
  return role === "super_admin" ? "/admin" : role === "owner" ? "/app" : "/work";
}
