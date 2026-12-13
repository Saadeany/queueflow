import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";

let n = 0;
const uid = () => `user-${Date.now()}-${n++}`;

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("rateLimit (in-memory fallback)", () => {
  it("allows up to the limit, then answers 429 with Retry-After", async () => {
    const id = uid();
    for (let i = 0; i < 3; i++) await rateLimit("t", id, 3, 60);
    const err = await rateLimit("t", id, 3, 60).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(HttpError);
    const http = err as HttpError;
    expect(http.status).toBe(429);
    expect(http.code).toBe("RATE_LIMITED");
    expect(Number(http.headers?.["Retry-After"])).toBeGreaterThan(0);
  });

  it("counts each bucket and id separately", async () => {
    const id = uid();
    await rateLimit("a", id, 1, 60);
    await expect(rateLimit("b", id, 1, 60)).resolves.toBeUndefined();
    await expect(rateLimit("a", uid(), 1, 60)).resolves.toBeUndefined();
  });

  it("starts a fresh window after it expires", async () => {
    const id = uid();
    await rateLimit("w", id, 1, 60);
    await expect(rateLimit("w", id, 1, 60)).rejects.toBeInstanceOf(HttpError);
    vi.advanceTimersByTime(61_000);
    await expect(rateLimit("w", id, 1, 60)).resolves.toBeUndefined();
  });
});
