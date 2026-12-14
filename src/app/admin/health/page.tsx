import { getRequestAppLocale } from "@/lib/app-locale-server";
import { adminDisplayLocale } from "@/lib/app-locale";
import { createAdminTranslator } from "@/lib/messages/admin";
import type { Metadata } from "next";
import { HealthDashboard } from "@/components/health-dashboard";
import { requirePlatformAdminPage } from "@/lib/authorization";
import { getDependencyHealthSnapshot } from "@/server/resilience/health-service";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const { locale } = adminDisplayLocale(await getRequestAppLocale());
  return { title: createAdminTranslator(locale)("System health"), robots: { index: false, follow: false } };
}

export default async function AdminHealthPage() {
  await requirePlatformAdminPage("/admin/health");
  const [snapshot, { locale }] = await Promise.all([getDependencyHealthSnapshot().catch(() => null), getRequestAppLocale().then(adminDisplayLocale)]);
  return <HealthDashboard kind="primary" locale={locale} snapshot={snapshot} />;
}
