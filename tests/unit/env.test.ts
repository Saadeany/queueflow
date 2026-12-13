import { afterEach, describe, expect, it, vi } from "vitest";

const KEYS = [
  "DATABASE_URL", "SESSION_SECRET", "ENABLE_DEMO", "ALLOW_DEMO_IN_PRODUCTION", "COOKIE_SECURE", "PUSH_ENDPOINT_ALLOWLIST",
  "REDIS_URL", "APP_URL", "TRUST_PROXY", "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "SMTP_SECURE", "EMAIL_FROM", "EMAIL_TRANSPORT",
];
const saved = { ...process.env };
const GOOD_SECRET = "s".repeat(40);
const BASE = { DATABASE_URL: "postgresql://x/y", SESSION_SECRET: GOOD_SECRET };
// A production configuration that is otherwise valid.
const PROD = { ...BASE, NODE_ENV: "production", APP_URL: "https://app.example.com", SMTP_HOST: "smtp.example.com", EMAIL_FROM: "QueueFlow <no-reply@example.com>" };

function setEnv(env: Record<string, string>) {
  for (const k of KEYS) delete process.env[k];
  Object.assign(process.env, { NODE_ENV: "test", ...env });
}

async function load() {
  vi.resetModules(); // getEnv() caches its result per module instance
  return (await import("@/lib/server/env")).getEnv();
}

afterEach(() => {
  for (const k of [...KEYS, "NODE_ENV"]) delete process.env[k];
  Object.assign(process.env, saved);
});

describe("getEnv", () => {
  it("requires DATABASE_URL and SESSION_SECRET", async () => {
    setEnv({});
    await expect(load()).rejects.toThrow(/DATABASE_URL/);
    setEnv({});
    await expect(load()).rejects.toThrow(/SESSION_SECRET/);
  });

  it("rejects a session secret shorter than 32 characters", async () => {
    setEnv({ DATABASE_URL: "postgresql://x/y", SESSION_SECRET: "short" });
    await expect(load()).rejects.toThrow(/at least 32/);
  });

  it("rejects the placeholder secret in production", async () => {
    setEnv({ ...PROD, SESSION_SECRET: "change-me-" + "x".repeat(40) });
    await expect(load()).rejects.toThrow(/placeholder/);
  });

  it("refuses demo mode in production unless explicitly overridden", async () => {
    setEnv({ ...PROD, ENABLE_DEMO: "true" });
    await expect(load()).rejects.toThrow(/Demo mode is disabled in production/);
    setEnv({ ...PROD, ENABLE_DEMO: "true", ALLOW_DEMO_IN_PRODUCTION: "true" });
    expect((await load()).ENABLE_DEMO).toBe(true);
  });

  it("defaults cookies to Secure in production only, and honours COOKIE_SECURE", async () => {
    setEnv({ ...BASE, NODE_ENV: "development" });
    expect((await load()).cookieSecure).toBe(false);
    setEnv(PROD);
    expect((await load()).cookieSecure).toBe(true);
    setEnv({ ...PROD, COOKIE_SECURE: "false" });
    expect((await load()).cookieSecure).toBe(false);
  });

  it("parses the push allowlist (trimmed, lower-cased, empties dropped)", async () => {
    setEnv({ ...BASE, PUSH_ENDPOINT_ALLOWLIST: " Push.Example.org , ,other.test " });
    expect((await load()).pushAllowlist).toEqual(["push.example.org", "other.test"]);
  });
});

describe("email and APP_URL configuration", () => {
  it("requires APP_URL in production (links in emails must not come from request headers)", async () => {
    setEnv({ ...PROD, APP_URL: "" });
    await expect(load()).rejects.toThrow(/APP_URL is required in production/);
  });

  it("requires SMTP settings in production unless EMAIL_TRANSPORT=log", async () => {
    setEnv({ ...PROD, SMTP_HOST: "", EMAIL_FROM: "" });
    await expect(load()).rejects.toThrow(/SMTP_HOST/);
    setEnv({ ...PROD, SMTP_HOST: "", EMAIL_FROM: "", EMAIL_TRANSPORT: "log" });
    expect((await load()).emailMode).toBe("log");
  });

  it("requires EMAIL_FROM whenever SMTP_HOST is set", async () => {
    setEnv({ ...BASE, SMTP_HOST: "smtp.example.com" });
    await expect(load()).rejects.toThrow(/EMAIL_FROM/);
  });

  it("uses SMTP when configured, logs otherwise, and lets EMAIL_TRANSPORT override", async () => {
    setEnv(BASE);
    expect((await load()).emailMode).toBe("log");
    setEnv({ ...BASE, SMTP_HOST: "smtp.example.com", EMAIL_FROM: "a@b.co" });
    const smtp = await load();
    expect(smtp.emailMode).toBe("smtp");
    expect(smtp.SMTP_PORT).toBe(587);
    setEnv({ ...BASE, SMTP_HOST: "smtp.example.com", EMAIL_FROM: "a@b.co", EMAIL_TRANSPORT: "log" });
    expect((await load()).emailMode).toBe("log");
  });

  it("builds the public URL without a trailing slash", async () => {
    setEnv({ ...BASE, APP_URL: "https://app.example.com/" });
    vi.resetModules();
    const mod = await import("@/lib/server/env");
    expect(mod.appUrl()).toBe("https://app.example.com");
  });
});
