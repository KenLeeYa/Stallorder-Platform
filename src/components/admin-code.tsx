import type { AppLocale } from "@/lib/app-locale";
import { adminText, describeAdminCode, type AdminCodeKind } from "@/lib/messages/admin-wording";

export function AdminCode({ locale, code, badge, technical, kind }: {
  locale: AppLocale; code: string; badge?: boolean; technical?: boolean; kind?: AdminCodeKind;
}) {
  const {label, technicalCode} = describeAdminCode(locale, code, kind);
  return <>
    <span className={badge ? "inline-flex rounded-full bg-stone-100 px-2 py-0.5 text-xs font-semibold text-stone-800" : undefined}>{label}</span>
    {technical ? <details className="mt-1 text-xs text-stone-600">
      <summary className="w-fit cursor-pointer">{adminText(locale, "technical")}</summary>
      <code className="block break-all font-mono">{code}</code>
    </details> : technicalCode !== null && <span className="block break-all font-mono text-xs text-stone-600">{adminText(locale, "technical")} · {technicalCode}</span>}
  </>;
}
