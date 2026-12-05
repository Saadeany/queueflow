import { route } from "@/lib/server/http";
import { getPublicKey } from "@/lib/server/push";

export const dynamic = "force-dynamic";

export const GET = route(async () => ({ publicKey: await getPublicKey() }));
