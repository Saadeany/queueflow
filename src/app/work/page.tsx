import type { Metadata } from "next";
import { WorkDashboard } from "@/components/work/work-dashboard";

export const metadata: Metadata = { title: "Operations" };

export default function Page() {
  return <WorkDashboard />;
}
