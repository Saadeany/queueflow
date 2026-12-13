import { ZodError, type ZodType } from "zod";
import { ensureSeeded } from "./seed";
import { getEnv } from "./env";
import { errorFields, log } from "./log";

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public extra?: Record<string, unknown>,
    public headers?: Record<string, string>,
  ) {
    super(message);
  }
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Defence in depth on top of SameSite=Lax: reject browser requests whose Origin is not this site. */
function assertSameOrigin(req: Request) {
  if (SAFE_METHODS.has(req.method)) return;
  const origin = req.headers.get("origin");
  if (!origin) return; // non-browser client; browsers always send Origin on cross-site unsafe requests
  const env = getEnv();
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new HttpError(403, "BAD_ORIGIN", "Cross-origin request blocked.");
  }
  const allowed = new Set<string>();
  if (env.APP_URL) allowed.add(new URL(env.APP_URL).host);
  const host = (env.TRUST_PROXY ? req.headers.get("x-forwarded-host") : null) ?? req.headers.get("host");
  if (host) allowed.add(host);
  if (!allowed.has(originHost)) throw new HttpError(403, "BAD_ORIGIN", "Cross-origin request blocked.");
}

export function route<C = unknown>(fn: (req: Request, ctx: C) => Promise<Response | unknown>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    const requestId = crypto.randomUUID();
    const started = Date.now();
    const path = new URL(req.url).pathname;
    // Log mutations and failures only; polling GETs would otherwise flood the logs.
    const respond = (res: Response) => {
      if (req.method !== "GET" || res.status >= 400) {
        log[res.status >= 500 ? "error" : "info"]("request", { requestId, method: req.method, path, status: res.status, ms: Date.now() - started });
      }
      return res;
    };
    try {
      assertSameOrigin(req);
      await ensureSeeded();
      const result = await fn(req, ctx);
      return respond(result instanceof Response ? result : Response.json(result));
    } catch (e) {
      if (e instanceof HttpError) {
        return respond(Response.json({ error: { code: e.code, message: e.message, extra: e.extra } }, { status: e.status, headers: e.headers }));
      }
      if (e instanceof ZodError) {
        return respond(Response.json({ error: { code: "VALIDATION", message: e.issues[0]?.message ?? "Invalid request." } }, { status: 422 }));
      }
      log.error("unhandled error", { requestId, method: req.method, path, ...errorFields(e) });
      return respond(
        Response.json(
          { error: { code: "SERVER", message: "Something went wrong on our side. Please try again.", extra: { requestId } } },
          { status: 500, headers: { "x-request-id": requestId } },
        ),
      );
    }
  };
}

export async function readJson<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new HttpError(400, "BAD_JSON", "Request body must be valid JSON.");
  }
  return schema.parse(body);
}

export type IdCtx = { params: Promise<{ id: string }> };

export async function idParam(ctx: IdCtx): Promise<number> {
  const { id } = await ctx.params;
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(404, "NOT_FOUND", "Not found.");
  return n;
}
