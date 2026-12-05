import type { Metadata } from "next";
import { ResetPassword } from "@/components/auth/password-flows";

export const metadata: Metadata = { title: "Reset password" };

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <ResetPassword token={token ?? null} />;
}
