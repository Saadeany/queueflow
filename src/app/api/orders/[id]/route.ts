import { z } from "zod";
import { route, readJson, idParam, type IdCtx } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { transitionOrder } from "@/lib/server/orders";

export const dynamic = "force-dynamic";

const schema = z.object({ action: z.enum(["ready", "cancel", "complete"]) });

export const PATCH = route(async (req, ctx: IdCtx) => {
  const user = await requireUser(["owner", "employee"]);
  const id = await idParam(ctx);
  const { action } = await readJson(req, schema);
  return { order: await transitionOrder(user, id, action) };
});
