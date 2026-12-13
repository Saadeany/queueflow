import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionState, homeFor } from "@/lib/server/auth";
import { getEnv } from "@/lib/server/env";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const s = await getSessionState();
  if (s.status === "ok") redirect(homeFor(s.user.role));
  return <LoginForm showDemo={getEnv().ENABLE_DEMO} />;
}
