import { route } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { getAnalytics } from "@/lib/server/analytics";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  const user = await requireUser(["owner"]);
  const p = new URL(req.url).searchParams;
  const b = p.get("branchId");
  const days = [7, 14].includes(Number(p.get("days"))) ? Number(p.get("days")) : 14;
  return getAnalytics(user, b && b !== "all" ? Number(b) : undefined, days);
});
