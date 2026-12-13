import { spawnSync } from "node:child_process";
import pg from "pg";

// If TEST_DATABASE_URL is set, wipe that database and apply all migrations before the suite runs.
// Safety: refuses to touch a database whose name does not contain "test".
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) return;
  const dbName = new URL(url).pathname.replace(/^\//, "");
  if (!/test/i.test(dbName)) {
    throw new Error(`Refusing to reset database "${dbName}": TEST_DATABASE_URL must point to a database whose name contains "test".`);
  }
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await client.end();
  const r = spawnSync(process.execPath, ["scripts/migrate.mjs"], { env: { ...process.env, DATABASE_URL: url }, stdio: "inherit" });
  if (r.status !== 0) throw new Error("Test database migration failed.");
}
