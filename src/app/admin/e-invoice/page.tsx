import type { ReactNode } from "react";
import { AdminCode } from "@/components/admin-code";
import { adminDisplayLocale } from "@/lib/app-locale";
import { getRequestAppLocale } from "@/lib/app-locale-server";
import { requirePlatformAdminPage } from "@/lib/authorization";
import { createAdminTranslator } from "@/lib/messages/admin";
import { adminText } from "@/lib/messages/admin-wording";
import { getAdminEInvoiceData } from "@/server/e-invoice/e-invoice-service";

export default async function AdminEInvoicePage() {
  await requirePlatformAdminPage("/admin/e-invoice");
  const [data, { locale }] = await Promise.all([getAdminEInvoiceData(), getRequestAppLocale().then(adminDisplayLocale)]);
  const m = createAdminTranslator(locale);
  const text = (key: Parameters<typeof adminText>[1]) => adminText(locale, key);
  const code = (value: string, kind?: "operation") => <AdminCode locale={locale} code={value} kind={kind} technical />;
  return (
    <main className="mx-auto min-h-[calc(100vh-76px)] max-w-7xl px-4 py-7 md:px-8">
      <header><p className="text-sm font-semibold text-teal-800">{text("monitor")}</p><h1 className="mt-1 text-3xl font-semibold">{text("einvoice")}</h1><p className="mt-2 text-sm text-stone-600">{text("readinessNote")}</p></header>
      <section className="mt-6 rounded-xl border border-stone-200 bg-stone-50 p-5 text-sm">
        {code(data.readiness)}
        <p className="mt-2">{text("productionIssue")} · {m(data.productionIssueEnabled ? "Enabled" : "Disabled")}</p><p>{text("evidence")}</p>
      </section>
      <section className="mt-6 grid gap-3 md:grid-cols-3">{data.providers.map(provider => (
        <article key={provider.provider} className="min-w-0 rounded-xl border border-stone-200 bg-white p-5">
          <h2 className="font-semibold"><AdminCode locale={locale} code={provider.provider} kind="provider" /></h2>
          <div className="mt-2 text-sm">{code(provider.contractStatus)}</div>
          <div className="mt-3 text-sm">{code(provider.liveBlocker)}</div>
        </article>
      ))}</section>
      <section className="mt-7"><h2 className="text-xl font-semibold">{text("connections")}</h2><div className="mt-3 overflow-x-auto"><table className="min-w-full text-left text-sm">
        <thead><tr className="border-b border-stone-200"><th className="p-3">{text("provider")}</th><th className="p-3">{text("environment")}</th><th className="p-3">{m("Status")}</th><th className="p-3 text-right">{text("merchantCount")}</th></tr></thead>
        <tbody>{data.connections.map(row => <tr key={`${row.provider}:${row.environment}:${row.status}`} className="border-b border-stone-100"><td className="p-3"><AdminCode locale={locale} code={row.provider} kind="provider" /></td><td className="p-3">{code(row.environment)}</td><td className="p-3">{code(row.status)}</td><td className="p-3 text-right">{row.count}</td></tr>)}</tbody>
      </table></div></section>
      <section className="mt-7 grid gap-5 lg:grid-cols-2">
        <Summary title={text("documents")} empty={text("empty")} rows={data.documents.map(row => [row.status, code(row.status), row.count])} />
        <Summary title={text("operations")} empty={text("empty")} rows={data.operations.map(row => [row.operationType + ":" + row.status, <>{code(row.operationType, "operation")}{code(row.status)}</>, row.count])} />
      </section>
      <section className="mt-6 rounded-xl border border-stone-200 bg-white p-5"><h2 className="font-semibold">{text("reconciliation")}</h2><p className="mt-2 text-3xl font-semibold tabular-nums">{data.openReconciliationCases}</p><p className="mt-2 text-sm text-stone-600">{text("differences")}</p></section>
      <section className="mt-6 rounded-xl border border-stone-200 bg-stone-50 p-5 text-sm"><strong>{text("paused")}</strong><p className="mt-1 text-stone-600">{text("gate")}</p></section>
    </main>
  );
}

function Summary({ title, rows, empty }: { title: string; rows: Array<[string, ReactNode, number]>; empty: string }) {
  return <section className="rounded-xl border border-stone-200 bg-white p-5"><h2 className="text-xl font-semibold">{title}</h2><div className="mt-3 divide-y divide-stone-100">{rows.map(([key, label, count]) => <div key={key} className="flex justify-between gap-3 py-2 text-sm"><div>{label}</div><strong>{count}</strong></div>)}{rows.length === 0 && <p className="py-3 text-sm text-stone-500">{empty}</p>}</div></section>;
}
