import type { Metadata } from "next";
import { SettingsView } from "@/components/owner/settings";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return <SettingsView />;
}
