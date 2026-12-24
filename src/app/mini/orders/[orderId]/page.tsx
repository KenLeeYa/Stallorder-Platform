import { notFound } from "next/navigation";

// No demo order is owned by a guest. Never resolve IDs against public orders.
export default function OrderPage() {
  notFound();
}
