import { sql } from "kysely";
import { db } from "@/db";
import { getRedis } from "@/lib/server/redis";

export const dynamic = "force-dynamic";

// Readiness probe for orchestrators/load balancers. Public, returns booleans only (no internals).
// The database is required; Redis is optional because rate limiting falls back to in-memory.
export async function GET() {
  let dbOk = false;
  try {
    await sql`select 1`.execute(db);
    dbOk = true;
  } catch {}
  let redisOk: boolean | null = null;
  const redis = getRedis();
  if (redis) {
    try {
      redisOk = (await redis.ping()) === "PONG";
    } catch {
      redisOk = false;
    }
  }
  return Response.json({ ok: dbOk, db: dbOk, redis: redisOk }, { status: dbOk ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
