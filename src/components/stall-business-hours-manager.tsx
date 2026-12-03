"use client";

import { useRef, useState } from "react";
import { Clock3, Save } from "lucide-react";
import { SettingsFeedbackDialog } from "@/components/settings-feedback-dialog";
import { csrfHeaders } from "@/lib/csrf-client";
import { businessDayLabels } from "@/lib/business-hours";
import { formatAppDate } from "@/lib/locale-format";
import { useMerchantMessages } from "@/lib/messages/merchant-client";
import { useUnsavedSettings } from "@/lib/unsaved-settings";

export type BusinessHourView = {
  dayOfWeek: number;
  opensAt: string;
  closesAt: string;
  lastOrderAt?: string | null;
  isClosed: boolean;
};

export function StallBusinessHoursManager({ stallId, initialHours }: { stallId: string; initialHours: BusinessHourView[] }) {
  const { locale, m, label } = useMerchantMessages();
  const normalized = businessDayLabels.map((_, dayOfWeek) => initialHours.find((hour) => hour.dayOfWeek === dayOfWeek) ?? { dayOfWeek, opensAt: "17:00", closesAt: "23:00", isClosed: false });
  const [hours, setHours] = useState(normalized);
  const [savedHours, setSavedHours] = useState(normalized);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [hasError, setHasError] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const containerRef = useRef<HTMLElement>(null);
  const dirty = JSON.stringify(hours) !== JSON.stringify(savedHours);
  useUnsavedSettings("business-hours", dirty);

  function update(dayOfWeek: number, changes: Partial<BusinessHourView>) {
    setHours((current) => current.map((hour) => hour.dayOfWeek === dayOfWeek ? { ...hour, ...changes } : hour));
  }

  async function save() {
    setBusy(true);
    setMessage("");
    setHasError(false);
    setFieldErrors({});
    try {
      const response = await fetch(`/api/merchant/stalls/${stallId}/business-hours`, {
        method: "PATCH",
        headers: csrfHeaders(),
        body: JSON.stringify({ hours }),
      });
      const payload = await response.json();
      if (!response.ok) {
        const nextFieldErrors = Object.fromEntries(
          Object.entries(parseFieldErrors(payload.fieldErrors)).map(([field, error]) => [field, label(error)]),
        );
        setFieldErrors(nextFieldErrors);
        setMessage(typeof payload.error === "string" ? label(payload.error) : m("目前無法儲存營業時間。"));
        setHasError(true);
        focusFirstInvalidField(containerRef.current, nextFieldErrors);
        return;
      }
      const next = businessDayLabels.map((_, dayOfWeek) => payload.hours.find((hour: BusinessHourView) => hour.dayOfWeek === dayOfWeek));
      setHours(next);
      setSavedHours(next);
      setMessage(m("營業時間已儲存。"));
    } catch (error) {
      setMessage(error instanceof Error ? label(error.message) : m("目前無法儲存營業時間。"));
      setHasError(true);
    } finally {
      setBusy(false);
    }
  }

  return <section ref={containerRef} aria-labelledby="business-hours-heading" data-settings-section data-settings-scope="business-hours" data-settings-search={m("營業時間 星期 開店 打烊 公休 多攤位範本")} className="border-b border-stone-200 data-[dirty=true]:border-l-2 data-[dirty=true]:border-l-amber-500">
    <div className="flex min-h-14 items-center gap-3 py-3 text-left">
      <Clock3 aria-hidden="true" className="h-5 w-5 shrink-0 text-teal-700" />
      <div className="min-w-0 flex-1">
        <h2 id="business-hours-heading" className="text-lg font-semibold">{m("營業時間")}</h2>
        <p className="mt-1 text-sm text-stone-600">{dirty ? m("有尚未儲存的變更") : m("可供多攤位範本複製。")}</p>
      </div>
    </div>
    <div className="pb-6">
      <div className="divide-y divide-stone-200 border-y border-stone-200">{hours.map((hour, index) => {
        const opensAtKey = `hours.${index}.opensAt`;
        const closesAtKey = `hours.${index}.closesAt`;
        return <div key={hour.dayOfWeek} className="grid gap-3 py-3 sm:grid-cols-[100px_max-content_minmax(0,1fr)] sm:items-center"><strong className="text-sm">{formatAppDate(locale, new Date(Date.UTC(2024, 0, 7 + hour.dayOfWeek)), { weekday: "long", timeZone: "UTC" })}</strong><label className="flex min-h-11 items-center gap-2 whitespace-nowrap text-xs font-semibold text-stone-600"><input type="checkbox" checked={hour.isClosed} onChange={(event) => update(hour.dayOfWeek, { isClosed: event.target.checked })} />{m("公休")}</label><div className="grid grid-cols-2 gap-3"><label className="text-xs font-semibold text-stone-600">{m("開始")}<input {...fieldValidationProps(opensAtKey, fieldErrors[opensAtKey])} type="time" disabled={hour.isClosed} value={hour.opensAt} onChange={(event) => update(hour.dayOfWeek, { opensAt: event.target.value })} className={timeInputClass(fieldErrors[opensAtKey])} />{fieldErrors[opensAtKey] ? <span id={fieldErrorId(opensAtKey)} role="alert" className="mt-1 block text-xs text-red-700">{fieldErrors[opensAtKey]}</span> : null}</label><label className="text-xs font-semibold text-stone-600">{m("結束")}<input {...fieldValidationProps(closesAtKey, fieldErrors[closesAtKey])} type="time" disabled={hour.isClosed} value={hour.closesAt} onChange={(event) => update(hour.dayOfWeek, { closesAt: event.target.value })} className={timeInputClass(fieldErrors[closesAtKey])} />{fieldErrors[closesAtKey] ? <span id={fieldErrorId(closesAtKey)} role="alert" className="mt-1 block text-xs text-red-700">{fieldErrors[closesAtKey]}</span> : null}</label></div></div>;
      })}</div>
      <fieldset className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4">
        <legend className="px-1 font-semibold">QR 最後點餐時間</legend>
        <p className="text-sm text-stone-700">{label("留空表示接單至打烊。超過設定時間會提醒顧客至櫃檯詢問；已成立訂單仍可追蹤與處理。")}</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{hours.map((hour, index) => {
          const key = `hours.${index}.lastOrderAt`;
          return <label key={hour.dayOfWeek} className="text-sm font-medium">{label(businessDayLabels[hour.dayOfWeek])}
            <input {...fieldValidationProps(key, fieldErrors[key])} type="time" disabled={hour.isClosed} value={hour.lastOrderAt ?? ""} onChange={(event) => update(hour.dayOfWeek, { lastOrderAt: event.target.value || null })} className={timeInputClass(fieldErrors[key])} />
            {fieldErrors[key] ? <span id={fieldErrorId(key)} role="alert" className="text-xs text-red-700">{fieldErrors[key]}</span> : null}
          </label>;
        })}</div>
        <p className="mt-3 text-xs text-stone-600">{label("特殊營業日會優先使用該日期的營業與最後點餐時間，請一併設定。")}</p>
      </fieldset>
      <button type="button" disabled={busy || !dirty} onClick={() => void save()} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-md bg-stone-900 px-4 text-sm font-semibold text-white disabled:opacity-50"><Save className="h-4 w-4" />{m("儲存營業時間")}</button>
    </div>
    {message ? <SettingsFeedbackDialog message={message} kind={hasError ? "error" : "success"} onClose={() => setMessage("")} focusAfterClose={() => focusFirstInvalidField(containerRef.current, fieldErrors)} /> : null}
  </section>;
}

function fieldErrorId(field: string) {
  return `business-hours-${field.replace(/\./g, "-")}-error`;
}

function fieldValidationProps(field: string, error?: string) {
  return {
    "data-field-key": field,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? fieldErrorId(field) : undefined,
  };
}

function timeInputClass(error?: string) {
  return `mt-1 h-11 w-full rounded-md border px-2 text-sm disabled:bg-stone-100 ${error ? "border-red-500 bg-red-50" : "border-stone-300"}`;
}

function parseFieldErrors(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => (
    typeof entry[1] === "string" && Boolean(entry[1].trim())
  )));
}

function focusFirstInvalidField(container: HTMLElement | null, fieldErrors: Record<string, string>) {
  const field = Object.keys(fieldErrors)[0];
  if (!field || field === "hours") return;
  requestAnimationFrame(() => {
    container?.querySelector<HTMLElement>(`[data-field-key="${CSS.escape(field)}"]`)?.focus();
  });
}
