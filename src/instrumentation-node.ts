// Node.js-only startup logic (see instrumentation.ts).
export async function registerNode() {
  if (process.env.NEXT_PHASE === "phase-production-build") return;

  // Fail fast on invalid configuration.
  const { getEnv } = await import("@/lib/server/env");
  getEnv();

  // Best-effort graceful shutdown: release DB and Redis connections, then exit.
  if (process.env.NODE_ENV === "production") {
    const { log } = await import("@/lib/server/log");
    let closing = false;
    const shutdown = async (signal: string) => {
      if (closing) return;
      closing = true;
      log.info("shutting down", { signal });
      const timer = setTimeout(() => process.exit(0), 5_000);
      try {
        const { closeDb } = await import("@/db");
        await closeDb();
      } catch {}
      try {
        const { getRedis } = await import("@/lib/server/redis");
        await getRedis()?.quit();
      } catch {}
      clearTimeout(timer);
      process.exit(0);
    };
    process.once("SIGTERM", () => void shutdown("SIGTERM"));
    process.once("SIGINT", () => void shutdown("SIGINT"));
  }
}
