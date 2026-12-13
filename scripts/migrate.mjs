// Minimal, dependency-light SQL migration runner.
//   npm run db:migrate   -> apply pending migrations
//   npm run db:status    -> list applied / pending
// Migrations are the files in /migrations, applied in filename order, each in a transaction.
// Applied files are checksummed: editing an applied migration is an error (add a new one instead).
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

// .env is optional (it is not present inside the Docker image; variables come from the environment).
try {
  await import("dotenv/config");
} catch {}

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "migrations");
const statusOnly = process.argv.includes("--status");
const LOCK_ID = 727274;

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is required (copy .env.example to .env).");
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });

async function main() {
  await client.connect();
  await client.query("select pg_advisory_lock($1)", [LOCK_ID]);
  await client.query(
    "create table if not exists schema_migrations (name text primary key, checksum text not null, applied_at timestamptz not null default now())",
  );
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
  const applied = new Map((await client.query("select name, checksum from schema_migrations")).rows.map((r) => [r.name, r.checksum]));
  let ran = 0;
  for (const file of files) {
    const text = await readFile(path.join(dir, file), "utf8");
    const checksum = createHash("sha256").update(text).digest("hex");
    const prev = applied.get(file);
    if (prev) {
      if (prev !== checksum) throw new Error(`Migration ${file} was modified after it was applied. Create a new migration instead.`);
      if (statusOnly) console.log(`applied  ${file}`);
      continue;
    }
    if (statusOnly) {
      console.log(`pending  ${file}`);
      continue;
    }
    console.log(`applying ${file}`);
    try {
      await client.query("begin");
      await client.query(text);
      await client.query("insert into schema_migrations (name, checksum) values ($1, $2)", [file, checksum]);
      await client.query("commit");
      ran++;
    } catch (e) {
      await client.query("rollback");
      throw e;
    }
  }
  if (!statusOnly) console.log(ran ? `Done. Applied ${ran} migration(s).` : "Database is up to date.");
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await client.query("select pg_advisory_unlock($1)", [LOCK_ID]);
    } catch {}
    await client.end().catch(() => {});
  });
