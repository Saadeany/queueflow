import type { Metadata } from "next";
import { DisplaySetup } from "@/components/display/display-setup";

export const metadata: Metadata = { title: "Display setup", robots: { index: false } };

export default function Page() {
  return <DisplaySetup />;
}
