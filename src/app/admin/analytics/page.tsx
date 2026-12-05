import type { Metadata } from "next";
import { AdminAnalytics } from "@/components/admin/analytics";

export const metadata: Metadata = { title: "Platform analytics" };

export default function Page() {
  return <AdminAnalytics />;
}
