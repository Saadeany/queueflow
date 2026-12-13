import type { Metadata } from "next";
import { DisplaysView } from "@/components/owner/displays";

export const metadata: Metadata = { title: "Displays" };

export default function Page() {
  return <DisplaysView />;
}
