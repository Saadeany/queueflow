import type { Metadata } from "next";
import { AdminLicenses } from "@/components/admin/licenses";

export const metadata: Metadata = { title: "Licenses" };

export default function Page() {
  return <AdminLicenses />;
}
