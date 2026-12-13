import type { Metadata } from "next";
import { OrderHistoryView } from "@/components/orders/order-history-view";

export const metadata: Metadata = { title: "Orders" };

export default function Page() {
  return <OrderHistoryView scope="owner" />;
}
