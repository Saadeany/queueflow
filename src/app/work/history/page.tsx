import type { Metadata } from "next";
import { OrderHistoryView } from "@/components/orders/order-history-view";

export const metadata: Metadata = { title: "Order History" };

export default function Page() {
  return <OrderHistoryView scope="employee" />;
}
