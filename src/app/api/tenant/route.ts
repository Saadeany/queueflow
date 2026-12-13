import { z } from "zod";
import { db } from "@/db";
import type { TenantRow } from "@/db/types";
import { route, readJson, HttpError } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { tenantOf } from "@/lib/server/orders";
import { DEFAULT_SETTINGS, type TenantDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

function dto(t: TenantRow): TenantDTO {
  return {
    name: t.name,
    slug: t.slug,
    settings: { ...DEFAULT_SETTINGS, ...t.settings },
    license: { id: `QF-LT-${String(t.id).padStart(5, "0")}`, type: "Lifetime", status: "Active", activatedAt: t.createdAt.toISOString() },
  };
}

export const GET = route(async () => {
  const user = await requireUser(["owner", "employee"]);
  const t = await db.selectFrom("tenants").selectAll().where("id", "=", tenantOf(user)).executeTakeFirst();
  if (!t) throw new HttpError(404, "NOT_FOUND", "Business not found.");
  return dto(t);
});

const settingsSchema = z
  .object({
    holdSeconds: z.number().int().min(15, "Minimum is 15 seconds.").max(900),
    allowEmployeeHistory: z.boolean(),
    allowEmployeeCancel: z.boolean(),
    trackingExpiryHours: z.number().int().min(1).max(72),
    pickupInstructions: z.string().trim().min(5, "Add pickup instructions.").max(240),
    brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex color like #0F766E."),
    tagline: z.string().trim().max(80),
    supportEmail: z.union([z.literal(""), z.string().trim().email("Enter a valid email address.")]),
    website: z.string().trim().max(120),
    notifyOnReady: z.boolean(),
    notifyTitle: z.string().trim().min(2).max(60),
    notifyBody: z.string().trim().min(2).max(140),
    vibrate: z.boolean(),
  })
  .partial();

const schema = z.object({ name: z.string().trim().min(2, "Business name is required.").max(80).optional(), settings: settingsSchema.optional() });

export const PATCH = route(async (req) => {
  const user = await requireUser(["owner"]);
  const body = await readJson(req, schema);
  const cur = await db.selectFrom("tenants").selectAll().where("id", "=", tenantOf(user)).executeTakeFirst();
  if (!cur) throw new HttpError(404, "NOT_FOUND", "Business not found.");
  const t = await db
    .updateTable("tenants")
    .set({ ...(body.name ? { name: body.name } : {}), settings: { ...DEFAULT_SETTINGS, ...cur.settings, ...body.settings } })
    .where("id", "=", cur.id)
    .returningAll()
    .executeTakeFirstOrThrow();
  return dto(t);
});
