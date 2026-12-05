import { z } from "zod";
import { route, readJson, HttpError } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { createOrder, listOrders } from "@/lib/server/orders";
import type { OrderStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

const STATUSES: OrderStatus[] = ["preparing", "ready", "completed", "cancelled"];

export const GET = route(async (req) => {
  const user = await requireUser(["owner", "employee"]);
  const p = new URL(req.url).searchParams;
  const branchId = p.get("branchId") && p.get("branchId") !== "all" ? Number(p.get("branchId")) : undefined;
  const statuses = (p.get("status") ?? "").split(",").filter((s): s is OrderStatus => STATUSES.includes(s as OrderStatus));
  let from = p.get("from") ? new Date(p.get("from")!) : undefined;
  const to = p.get("to") ? new Date(p.get("to")!) : undefined;
  if ((from && isNaN(from.getTime())) || (to && isNaN(to.getTime()))) throw new HttpError(422, "VALIDATION", "Invalid date filter.");
  if (user.role === "employee") {
    if (p.get("history") === "1") {
      if (!user.canViewHistory) throw new HttpError(403, "HISTORY_FORBIDDEN", "Your role doesn't include order history.");
    } else {
      const floor = new Date(Date.now() - 24 * 3600_000);
      if (!from || from < floor) from = floor;
    }
  }
  const limit = Math.min(Number(p.get("limit") ?? 300) || 300, 1000);
  return { orders: await listOrders(user, { branchId, statuses, from, to, q: p.get("q") ?? undefined, limit }) };
});

const createSchema = z.object({
  branchId: z.number().int().positive(),
  posNumber: z
    .string()
    .trim()
    .min(1, "Enter the POS order number.")
    .max(20, "Order numbers can be up to 20 characters.")
    .regex(/^[A-Za-z0-9][A-Za-z0-9\-#_/ ]*$/, "Use letters, numbers and dashes only."),
});

export const POST = route(async (req) => {
  const user = await requireUser(["owner", "employee"]);
  const body = await readJson(req, createSchema);
  const order = await createOrder(user, body.branchId, body.posNumber);
  return Response.json({ order }, { status: 201 });
});
