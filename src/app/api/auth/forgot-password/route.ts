import { z } from "zod";
import { after } from "next/server";
import { route, readJson } from "@/lib/server/http";
import { requestPasswordReset } from "@/lib/server/accounts";
import { clientIp, rateLimit } from "@/lib/server/rate-limit";
import { errorFields, log } from "@/lib/server/log";

export const dynamic = "force-dynamic";

const schema = z.object({ email: z.string().trim().toLowerCase().email("Enter a valid email address.") });

// Always answers the same way, whether or not the account exists, and does the work after the response
// is sent so response time does not reveal it either.
export const POST = route(async (req) => {
  const ip = clientIp(req);
  if (ip) await rateLimit("forgot:ip", ip, 20, 3600);
  const { email } = await readJson(req, schema);
  await rateLimit("forgot:email", email, 5, 3600);
  after(() => requestPasswordReset(email).catch((e) => log.error("password reset failed", errorFields(e))));
  return { ok: true };
});
