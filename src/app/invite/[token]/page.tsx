import type { Metadata } from "next";
import { InviteFlow, type InviteState } from "@/components/auth/invite-flow";
import { AcceptInvite } from "@/components/auth/accept-invite";
import { lookupInvitation } from "@/lib/server/accounts";
import { getEnv } from "@/lib/server/env";

export const metadata: Metadata = { title: "Accept invitation", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

// Demo mode only: the platform-admin preview screens link to these fixed tokens (owner invitation mock, until tenants go live).
const DEMO_STATES: Record<string, InviteState> = {
  "demo-valid": "valid",
  "demo-expired": "expired",
  "demo-revoked": "revoked",
  "demo-accepted": "accepted",
};

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (getEnv().ENABLE_DEMO && DEMO_STATES[token]) return <InviteFlow state={DEMO_STATES[token]} />;
  const inv = await lookupInvitation(token);
  if (inv.state !== "valid") return <InviteFlow state={inv.state} />;
  return <AcceptInvite token={token} email={inv.email} name={inv.name} business={inv.business} brandColor={inv.brandColor} jobTitle={inv.jobTitle} />;
}
