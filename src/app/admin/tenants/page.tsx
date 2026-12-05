import type { Metadata } from "next";
import { AdminTenants } from "@/components/admin/tenants";

export const metadata: Metadata = { title: "Tenants" };

export default function Page() {
  return <AdminTenants />;
}
