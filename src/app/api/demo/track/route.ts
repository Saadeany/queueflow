import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { route, HttpError } from "@/lib/server/http";

export const dynamic = "force-dynamic";

// DEMO ONLY: opens the customer tracking page for a seeded order, like scanning its QR code.
export const GET = route(async (req) => {
  const pos = (new URL(req.url).searchParams.get("order") ?? "A-1046").toUpperCase();
  const [o] = await db.select().from(orders).where(eq(orders.posNumber, pos)).orderBy(desc(orders.createdAt)).limit(1);
  if (!o) throw new HttpError(404, "NOT_FOUND", "Demo order not found.");
  return new Response(null, { status: 307, headers: { Location: `/track/${o.trackToken}` } });
});
