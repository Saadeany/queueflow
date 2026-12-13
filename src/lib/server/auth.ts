import crypto from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import type { Role, SessionUser, TenantSettings } from "@/lib/types";
import { DEFAULT_SETTINGS } from "@/lib/types";
import { HttpError } from "./http";
import { getEnv } from "./env";

const COOKIE = "qf_session";
const MAX_AGE = 12 * 60 * 60;

const scrypt = promisify(crypto.scrypt) as (pw: string, salt: string, keylen: number) => Promise<Buffer>;

function sign(v: string) {
  return crypto.createHmac("sha256", getEnv().SESSION_SECRET).update(v).digest("base64url");
}

export function hashToken(t: string) {
  return crypto.createHash("sha256").update(t).digest("hex");
}
export function randomToken(bytes = 16) {
  return crypto.randomBytes(bytes).toString("base64url");
}

export async function hashPassword(pw: string) {
  const salt = crypto.randomBytes(16).toString("hex");
  return `${salt}:${(await scrypt(pw, salt, 32)).toString("hex")}`;
}
export async function verifyPassword(pw: string, stored: string | null) {
  if (!stored) return false;
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const a = Buffer.from(hash, "hex");
  const b = await scrypt(pw, salt, 32);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

let dummyHash: Promise<string> | undefined;
/** Spend the same time as a real check so unknown emails can't be told apart by response time. */
export async function burnPasswordCheck(pw: string) {
  dummyHash ??= hashPassword("queueflow-not-a-real-password");
  await verifyPassword(pw, await dummyHash);
}

/** `version` is users.session_version: bumping it (password change/reset) invalidates every older session cookie. */
export async function setSessionCookie(uid: number, version = 0) {
  const payload = Buffer.from(JSON.stringify({ uid, v: version, exp: Date.now() + MAX_AGE * 1000 })).toString("base64url");
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: getEnv().cookieSecure,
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
  const ok = sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  if (!ok) return { status: "expired" };
  let data: { uid: number; v?: number; exp: number };
  try {
    data = JSON.parse(Buffer.from(payload, "base64url").toString());
  } catch {
    return { status: "expired" };
  }
  if (typeof data.uid !== "number" || !data.exp || data.exp < Date.now()) return { status: "expired" };
  const row = await db
    .selectFrom("users as u")
    .leftJoin("tenants as t", "t.id", "u.tenantId")
    .select([
      "u.id",
      "u.name",
      "u.email",
      "u.role",
      "u.jobTitle",
      "u.tenantId",
      "u.branchIds",
      "u.status",
      "u.sessionVersion",
      "t.name as tenantName",
      "t.status as tenantStatus",
      "t.settings as tenantSettings",
    ])
    .where("u.id", "=", data.uid)
    .executeTakeFirst();
  if (!row || row.status !== "active") return { status: "expired" };
  if ((data.v ?? 0) !== row.sessionVersion) return { status: "expired" }; // password changed/reset since this session started
  if (row.tenantId && row.tenantStatus !== "active") return { status: "expired" };
  const settings: TenantSettings = { ...DEFAULT_SETTINGS, ...(row.tenantSettings ?? {}) };
  const manager = row.jobTitle === "Manager" || row.role === "owner";
  return {
    status: "ok",
    user: {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role as Role,
      jobTitle: row.role === "owner" ? "Owner" : row.role === "super_admin" ? "Platform admin" : row.jobTitle,
      tenantId: row.tenantId,
      tenantName: row.tenantName ?? null,
      branchIds: row.branchIds,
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
