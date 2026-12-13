import { z } from "zod";
import { route, readJson } from "@/lib/server/http";
import { hashToken } from "@/lib/server/auth";
import { resetPassword } from "@/lib/server/accounts";
import { clientIp, rateLimit } from "@/lib/server/rate-limit";
import { passwordRules } from "@/lib/password";

export const dynamic = "force-dynamic";

const schema = z.object({ token: z.string().min(20).max(100), password: passwordRules });

export const POST = route(async (req) => {
  const ip = clientIp(req);
  if (ip) await rateLimit("reset:ip", ip, 30, 3600);
  const body = await readJson(req, schema);
  await rateLimit("reset", hashToken(body.token).slice(0, 24), 10, 900);
  await resetPassword(body.token, body.password);
  return { ok: true };
});
