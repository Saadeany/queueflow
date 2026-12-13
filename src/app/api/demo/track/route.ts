import { db } from "@/db";
import { route, HttpError } from "@/lib/server/http";
import { getEnv } from "@/lib/server/env";

export const dynamic = "force-dynamic";

// DEMO ONLY (ENABLE_DEMO=true): opens the customer tracking page for a seeded order, like scanning its QR code.
export const GET = route(async (req) => {
  if (!getEnv().ENABLE_DEMO) throw new HttpError(404, "NOT_FOUND", "Not found.");
  const pos = (new URL(req.url).searchParams.get("order") ?? "A-1046").toUpperCase();
  const o = await db.selectFrom("orders").select("trackToken").where("posNumber", "=", pos).orderBy("createdAt", "desc").limit(1).executeTakeFirst();
  if (!o) throw new HttpError(404, "NOT_FOUND", "Demo order not found.");
  return new Response(null, { status: 307, headers: { Location: `/track/${o.trackToken}` } });
});
