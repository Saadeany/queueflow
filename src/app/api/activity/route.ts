import { route } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { listActivity } from "@/lib/server/orders";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  const user = await requireUser(["owner", "employee"]);
  const p = new URL(req.url).searchParams;
  const b = p.get("branchId");
  return { activity: await listActivity(user, b && b !== "all" ? Number(b) : undefined, Number(p.get("limit") ?? 12) || 12) };
});
