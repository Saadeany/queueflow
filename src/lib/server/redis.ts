import Redis from "ioredis";
import { getEnv } from "./env";
import { log } from "./log";

const g = globalThis as typeof globalThis & { __qfRedis?: Redis | null };

/** Returns a shared Redis client, or null when REDIS_URL is not configured. Commands fail fast when disconnected. */
export function getRedis(): Redis | null {
  if (g.__qfRedis !== undefined) return g.__qfRedis;
  const url = getEnv().REDIS_URL;
  if (!url) return (g.__qfRedis = null);
  const client = new Redis(url, { maxRetriesPerRequest: 1, enableOfflineQueue: false, connectTimeout: 2_000 });
  let lastLog = 0;
  client.on("error", (e) => {
    // Throttled: while Redis is down, ioredis reports an error on every reconnect attempt.
    if (Date.now() - lastLog > 5 * 60_000) {
      lastLog = Date.now();
      log.error("redis error (rate limiting falls back to in-memory)", { error: e.message });
    }
  });
  return (g.__qfRedis = client);
}
