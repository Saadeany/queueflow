import type { Metadata } from "next";
import { OnboardingWizard } from "@/components/auth/onboarding-wizard";

export const metadata: Metadata = { title: "Set up your business" };

export default function Page() {
  return <OnboardingWizard />;
}
