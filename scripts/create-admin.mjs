// Creates (or resets the password of) a platform super admin. The only way to get the first admin
// into a database that is not seeded with demo data.
//
//   npm run admin:create -- --email you@example.com --name "Your Name"
//   npm run admin:create -- --email you@example.com --reset        (new password for an existing admin)
//
// The password is prompted for (hidden). For non-interactive use (Docker, CI) set ADMIN_PASSWORD instead.
// Docker:  docker compose run --rm -e ADMIN_PASSWORD='...' migrate node scripts/create-admin.mjs --email you@example.com
import crypto from "node:crypto";
import readline from "node:readline";
import { promisify } from "node:util";
import pg from "pg";

// .env is optional (not present in the Docker image).
try {
  await import("dotenv/config");
} catch {}

const scrypt = promisify(crypto.scrypt);

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : "";
}
const has = (name) => process.argv.includes(`--${name}`);
const fail = (msg) => {
  console.error(`Error: ${msg}`);
  process.exit(1);
};

function ask(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      process.stdout.write(question);
      rl._writeToOutput = () => {}; // do not echo the password
      rl.question("", (a) => {
        rl.close();
        process.stdout.write("\n");
        resolve(a);
      });
    } else {
      rl.question(question, (a) => {
        rl.close();
        resolve(a);
      });
    }
  });
}

// Keep in sync with src/lib/password.ts and src/lib/server/auth.ts (hash format: "<salt hex>:<scrypt hex>").
function passwordProblem(pw) {
  if (pw.length < 10) return "Use at least 10 characters.";
  if (pw.length > 200) return "Use at most 200 characters.";
  if (!/[A-Z]/.test(pw)) return "Include an uppercase letter.";
  if (!/[0-9]/.test(pw)) return "Include a number.";
  return null;
}
async function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString("hex");
  return `${salt}:${(await scrypt(pw, salt, 32)).toString("hex")}`;
}

if (!process.env.DATABASE_URL) fail("DATABASE_URL is required (copy .env.example to .env).");

let email = arg("email");
if (!email) email = (await ask("Admin email: ")).trim();
email = email.toLowerCase();
if (!/^\S+@\S+\.\S+$/.test(email)) fail("Enter a valid email address.");
const reset = has("reset");
let name = arg("name") || "Platform Admin";

let password = process.env.ADMIN_PASSWORD;
if (!password) {
  password = await ask("Password: ", true);
  const again = await ask("Repeat password: ", true);
  if (password !== again) fail("The passwords don't match.");
}
const problem = passwordProblem(password);
if (problem) fail(problem);

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  const existing = (await client.query("select id, role from users where lower(email) = $1", [email])).rows[0];
  const hash = await hashPassword(password);
  if (existing) {
    if (existing.role !== "super_admin") fail("A non-admin user already uses that email.");
    if (!reset) fail("That admin already exists. Add --reset to set a new password for it.");
    await client.query("update users set password_hash = $1, status = 'active', session_version = session_version + 1 where id = $2", [hash, existing.id]);
    console.log(`Password reset for ${email}. All of their sessions were signed out.`);
  } else {
    if (reset) fail("No admin with that email exists (remove --reset to create it).");
    await client.query(
      "insert into users (tenant_id, role, name, email, password_hash, job_title, status) values (null, 'super_admin', $1, $2, $3, 'Platform admin', 'active')",
      [name, email, hash],
    );
    console.log(`Super admin created: ${email}. Sign in at /login.`);
  }
} finally {
  await client.end();
}
