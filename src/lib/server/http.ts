import { ZodError, type ZodType } from "zod";
import { ensureSeeded } from "./seed";

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public extra?: Record<string, unknown>,
  ) {
    super(message);
  }
}

export function route<C = unknown>(fn: (req: Request, ctx: C) => Promise<Response | unknown>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    try {
      await ensureSeeded();
      const result = await fn(req, ctx);
      return result instanceof Response ? result : Response.json(result);
    } catch (e) {
      if (e instanceof HttpError) {
        return Response.json(
          { error: { code: e.code, message: e.message, extra: e.extra } },
          { status: e.status },
        );
      }
      if (e instanceof ZodError) {
        return Response.json(
          { error: { code: "VALIDATION", message: e.issues[0]?.message ?? "Invalid request." } },
          { status: 422 },
        );
      }
      console.error(e);
      return Response.json(
        { error: { code: "SERVER", message: "Something went wrong on our side. Please try again." } },
        { status: 500 },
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
