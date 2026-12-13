import { z } from "zod";
import { route, readJson } from "@/lib/server/http";
import { hashToken, homeFor, setSessionCookie } from "@/lib/server/auth";
import { acceptInvitation } from "@/lib/server/accounts";
import { clientIp, rateLimit } from "@/lib/server/rate-limit";
import { passwordRules } from "@/lib/password";

export const dynamic = "force-dynamic";

const schema = z.object({
  token: z.string().min(20).max(100),
  name: z.string().trim().min(2, "Enter your full name.").max(80),
  password: passwordRules,
});

export const POST = route(async (req) => {
  const ip = clientIp(req);
  if (ip) await rateLimit("accept:ip", ip, 30, 3600);
  const body = await readJson(req, schema);
  await rateLimit("accept", hashToken(body.token).slice(0, 24), 10, 900);
  const r = await acceptInvitation(body.token, body.name, body.password);
  await setSessionCookie(r.userId, r.sessionVersion);
  return { redirect: homeFor(r.role) };
});
