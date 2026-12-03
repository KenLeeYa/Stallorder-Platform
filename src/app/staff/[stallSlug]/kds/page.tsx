import { redirect } from "next/navigation";

export default async function StaffKitchenPage({ params }: { params: Promise<{ stallSlug: string }> }) {
  const { stallSlug } = await params;
  redirect(`/kitchen?stall=${encodeURIComponent(stallSlug)}`);
}
