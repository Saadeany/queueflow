import type { Metadata } from "next";
import { AdminInvitations } from "@/components/admin/invitations";

export const metadata: Metadata = { title: "Invitations" };

export default function Page() {
  return <AdminInvitations />;
}
