import type { Metadata } from "next";
import { BranchesView } from "@/components/owner/branches";

export const metadata: Metadata = { title: "Branches" };

export default function Page() {
  return <BranchesView />;
}
