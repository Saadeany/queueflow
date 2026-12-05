import type { Metadata } from "next";
import { InviteFlow, type InviteState } from "@/components/auth/invite-flow";

export const metadata: Metadata = { title: "Accept invitation" };

// PREVIEW: invitation lookups are mocked by token name until the invitation service is connected.
const STATES: Record<string, InviteState> = {
  "demo-valid": "valid",
  "demo-expired": "expired",
  "demo-revoked": "revoked",
  "demo-accepted": "accepted",
};

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <InviteFlow state={STATES[token] ?? "invalid"} />;
}
