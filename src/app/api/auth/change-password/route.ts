import { z } from "zod";
import { route, readJson } from "@/lib/server/http";
import { requireUser, setSessionCookie } from "@/lib/server/auth";
import { changePassword } from "@/lib/server/accounts";
import { rateLimit } from "@/lib/server/rate-limit";
import { passwordRules } from "@/lib/password";

export const dynamic = "force-dynamic";

const schema = z.object({
  currentPassword: z.string().min(1, "Enter your current password.").max(200),
  newPassword: passwordRules,
});

export const POST = route(async (req) => {
  const user = await requireUser();
  await rateLimit("pwchange", String(user.id), 10, 900);
  const body = await readJson(req, schema);
  const { sessionVersion } = await changePassword(user.id, body.currentPassword, body.newPassword);
  // Every other device is now signed out; keep this one signed in with a fresh cookie.
  await setSessionCookie(user.id, sessionVersion);
  return { ok: true };
});
