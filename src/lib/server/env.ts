import { z } from "zod";
import { log } from "./log";

const flag = z.enum(["true", "false"]).default("false").transform((v) => v === "true");

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z.string().min(1, "DATABASE_URL is required."),
    SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 characters (generate: openssl rand -base64 48)."),
    APP_URL: z.url().optional(),
    REDIS_URL: z.string().min(1).optional(),
    TRUST_PROXY: flag,
    COOKIE_SECURE: z
      .enum(["true", "false"])
      .optional()
      .transform((v) => (v === undefined ? undefined : v === "true")),
    ENABLE_DEMO: flag,
    ALLOW_DEMO_IN_PRODUCTION: flag,
    DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
    PUSH_ENDPOINT_ALLOWLIST: z.string().optional(),
    // Email (SMTP). Without SMTP_HOST emails are only logged, which is allowed outside production.
    SMTP_HOST: z.string().min(1).optional(),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_USER: z.string().min(1).optional(),
    SMTP_PASS: z.string().min(1).optional(),
    SMTP_SECURE: flag,
    EMAIL_FROM: z.string().min(3).optional(),
    EMAIL_TRANSPORT: z.enum(["smtp", "log"]).optional(),
  })
  .superRefine((v, ctx) => {
    const prod = v.NODE_ENV === "production";
    if (prod && v.SESSION_SECRET.startsWith("change-me")) {
      ctx.addIssue({ code: "custom", path: ["SESSION_SECRET"], message: "Replace the placeholder secret before running in production." });
    }
    if (prod && v.ENABLE_DEMO && !v.ALLOW_DEMO_IN_PRODUCTION) {
      ctx.addIssue({ code: "custom", path: ["ENABLE_DEMO"], message: "Demo mode is disabled in production (set ALLOW_DEMO_IN_PRODUCTION=true to override)." });
    }
    // Links in invitation / password-reset emails are built from APP_URL, never from request headers (Host-header poisoning).
    if (prod && !v.APP_URL) {
      ctx.addIssue({ code: "custom", path: ["APP_URL"], message: "APP_URL is required in production (e.g. https://app.example.com); it is used for links in emails." });
    }
    if (v.SMTP_HOST && !v.EMAIL_FROM) {
      ctx.addIssue({ code: "custom", path: ["EMAIL_FROM"], message: 'EMAIL_FROM is required when SMTP_HOST is set (e.g. "QueueFlow <no-reply@example.com>").' });
    }
    if (v.EMAIL_TRANSPORT === "smtp" && !v.SMTP_HOST) {
      ctx.addIssue({ code: "custom", path: ["SMTP_HOST"], message: "SMTP_HOST is required when EMAIL_TRANSPORT=smtp." });
    }
    if (prod && !v.SMTP_HOST && v.EMAIL_TRANSPORT !== "log") {
      ctx.addIssue({ code: "custom", path: ["SMTP_HOST"], message: "Configure SMTP_HOST + EMAIL_FROM so invitations and password resets can be emailed (or set EMAIL_TRANSPORT=log to only log them)." });
    }
  });

export type Env = z.output<typeof schema> & {
  isProd: boolean;
  cookieSecure: boolean;
  pushAllowlist: string[];
  emailMode: "smtp" | "log";
};

let cached: Env | undefined;

export function getEnv(): Env {
  if (cached) return cached;
  const raw = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== undefined && v !== ""));
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join(".") || "env"}: ${i.message}`);
    throw new Error(`Invalid environment configuration:\n${lines.join("\n")}\nCopy .env.example to .env and fill in the values.`);
  }
  const v = parsed.data;
  const isProd = v.NODE_ENV === "production";
  const emailMode = v.EMAIL_TRANSPORT ?? (v.SMTP_HOST ? "smtp" : "log");
  if (isProd && !v.REDIS_URL) {
    log.warn("REDIS_URL is not set: rate limiting is per-instance and resets on restart.");
  }
  if (isProd && emailMode === "log") {
    log.warn("EMAIL_TRANSPORT=log: emails are NOT delivered, they are only written to the logs (links included).");
  }
  cached = {
    ...v,
    isProd,
    emailMode,
    cookieSecure: v.COOKIE_SECURE ?? isProd,
    pushAllowlist: (v.PUSH_ENDPOINT_ALLOWLIST ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  };
  return cached;
}

export const isDemoEnabled = () => getEnv().ENABLE_DEMO;

/** Public base URL used for links in emails (no trailing slash). */
export function appUrl(): string {
  return (getEnv().APP_URL ?? `http://localhost:${process.env.PORT ?? 3000}`).replace(/\/+$/, "");
}
