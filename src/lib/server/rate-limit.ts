import { getEnv } from "./env";
import { getRedis } from "./redis";
import { HttpError } from "./http";

const LUA = "local c = redis.call('INCR', KEYS[1]) if c == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end return {c, redis.call('TTL', KEYS[1])}";

const mem = new Map<string, { count: number; resetAt: number }>();

function hitMemory(key: string, windowSec: number) {
  const now = Date.now();
  if (mem.size > 10_000) for (const [k, v] of mem) if (v.resetAt <= now) mem.delete(k);
  let e = mem.get(key);
  if (!e || e.resetAt <= now) {
    e = { count: 0, resetAt: now + windowSec * 1000 };
    mem.set(key, e);
  }
  e.count++;
  return { count: e.count, retryAfter: Math.max(1, Math.ceil((e.resetAt - now) / 1000)) };
}

async function hit(key: string, windowSec: number) {
  const redis = getRedis();
  if (redis) {
    try {
      const [count, ttl] = (await redis.eval(LUA, 1, `rl:${key}`, windowSec)) as [number, number];
      return { count, retryAfter: Math.max(1, ttl) };
    } catch {
      // Redis unavailable: fall back to the per-instance limiter rather than failing requests.
    }
  }
  return hitMemory(key, windowSec);
}

/** Throws HTTP 429 when `id` exceeds `limit` hits per `windowSec` for the named bucket. */
export async function rateLimit(name: string, id: string, limit: number, windowSec: number) {
  const { count, retryAfter } = await hit(`${name}:${id}`, windowSec);
  if (count > limit) {
    throw new HttpError(429, "RATE_LIMITED", "Too many requests. Please wait a moment and try again.", { retryAfter }, { "Retry-After": String(retryAfter) });
  }
}

/** Client IP, only trusted when TRUST_PROXY=true (i.e. the app sits behind a proxy that sets the header). */
export function clientIp(req: Request): string | null {
  if (!getEnv().TRUST_PROXY) return null;
  const xff = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return xff || req.headers.get("x-real-ip") || null;
}
