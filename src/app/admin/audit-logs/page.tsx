import type { Metadata } from "next";
import { AdminAuditLogs } from "@/components/admin/audit";

export const metadata: Metadata = { title: "Audit logs" };

export default function Page() {
  return <AdminAuditLogs />;
}
