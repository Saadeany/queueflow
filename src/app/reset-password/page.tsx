import type { Metadata } from "next";
import { ResetPassword } from "@/components/auth/password-flows";
import { resetTokenState } from "@/lib/server/accounts";

export const metadata: Metadata = { title: "Reset password", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const state = token ? await resetTokenState(token) : "invalid";
  return <ResetPassword token={token ?? null} valid={state === "valid"} />;
}
