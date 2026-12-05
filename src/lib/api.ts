import type { ApiErrorBody } from "@/lib/types";

export class ApiError extends Error {
  constructor(
    public status: number, // 0 = network failure
    public code: string,
    message: string,
    public extra?: Record<string, unknown>,
  ) {
    super(message);
  }
  get isNetwork() {
    return this.status === 0;
  }
}

export async function api<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, headers, ...rest } = init ?? {};
  let res: Response;
  try {
    res = await fetch(path, {
      ...rest,
      cache: "no-store",
      headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...headers },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch {
    throw new ApiError(0, "NETWORK", "Can't reach QueueFlow. Check your internet connection and try again.");
  }
  if (!res.ok) {
    let body: ApiErrorBody | null = null;
    try {
      body = (await res.json()) as ApiErrorBody;
    } catch {}
    const code = body?.error.code ?? "HTTP_ERROR";
    if (res.status === 401 && typeof window !== "undefined" && code === "SESSION_EXPIRED") {
      window.location.href = "/session-expired";
    }
    throw new ApiError(res.status, code, body?.error.message ?? "Something went wrong. Please try again.", body?.error.extra);
  }
  return (await res.json()) as T;
}

export const post = <T>(path: string, json: unknown) => api<T>(path, { method: "POST", json });
export const patch = <T>(path: string, json: unknown) => api<T>(path, { method: "PATCH", json });
