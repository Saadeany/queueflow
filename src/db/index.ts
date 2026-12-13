import { CamelCasePlugin, Kysely, PostgresDialect } from "kysely";
import { Pool } from "pg";
import { getEnv } from "@/lib/server/env";
import { errorFields, log } from "@/lib/server/log";
import type { Database } from "./types";

const g = globalThis as typeof globalThis & { __qfPool?: Pool; __qfDb?: Kysely<Database> };

function createPool() {
  const env = getEnv();
  const pool = new Pool({
    connectionString: env.DATABASE_URL,
    max: env.DB_POOL_MAX,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    statement_timeout: 15_000,
  });
  pool.on("error", (e) => log.error("pg pool error", errorFields(e)));
  return pool;
}

export function getPool(): Pool {
  return (g.__qfPool ??= createPool());
}

function getDb(): Kysely<Database> {
  return (g.__qfDb ??= new Kysely<Database>({
    dialect: new PostgresDialect({ pool: getPool() }),
    plugins: [new CamelCasePlugin({ maintainNestedObjectKeys: true })],
  }));
}

/**
 * Lazily-created typed query builder. Creation is deferred to first use so that importing this module
 * (e.g. during `next build`) never requires DATABASE_URL.
 */
export const db: Kysely<Database> = new Proxy({} as Kysely<Database>, {
  get(_target, prop) {
    const real = getDb();
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

export async function closeDb() {
  if (g.__qfDb) {
    await g.__qfDb.destroy();
    g.__qfDb = undefined;
    g.__qfPool = undefined;
  }
}
