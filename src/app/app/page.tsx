import type { Metadata } from "next";
import { OwnerOverview } from "@/components/owner/overview";

export const metadata: Metadata = { title: "Overview" };

export default function Page() {
  return <OwnerOverview />;
}
