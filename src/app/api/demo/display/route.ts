import { eq } from "drizzle-orm";
import { db } from "@/db";
import { displays } from "@/db/schema";
import { route, HttpError } from "@/lib/server/http";
import { DEMO_DISPLAY_TOKENS } from "@/lib/server/seed";
import { hashToken } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

// DEMO ONLY: redirects to a seeded demo display so the full workflow can be tried without pairing hardware.
export const GET = route(async (req) => {
  const b = new URL(req.url).searchParams.get("branch") === "newcairo" ? "newcairo" : "downtown";
  const token = DEMO_DISPLAY_TOKENS[b];
  const [d] = await db.select().from(displays).where(eq(displays.tokenHash, hashToken(token))).limit(1);
  if (!d || d.status === "revoked") throw new HttpError(404, "NOT_FOUND", "The demo display has been revoked or rotated.");
  return new Response(null, { status: 307, headers: { Location: `/display/${token}` } });
});
