import type { Metadata } from "next";
import { AdminOverview } from "@/components/admin/overview";

export const metadata: Metadata = { title: "Platform overview" };

export default function Page() {
  return <AdminOverview />;
}
