"use client";

import { useId, useState, type ReactNode } from "react";
import { Download, Lightbulb, LightbulbOff, Signal, SignalLow, WifiOff } from "lucide-react";
import { LocaleSelector } from "@/components/locale-selector";
import { useAppLocale } from "@/components/locale-provider";
import { usePwaRuntime } from "@/components/pwa-runtime";
import { ThemeToggle } from "@/components/theme-toggle";
import { AccessibilityModeToggle } from "@/components/accessibility-mode-toggle";

export function PwaControls({
  showWakeLock = false,
  showLocale = true,
  showQualityLabel = true,
  showNetworkStatus = true,
  showInstall = true,
  afterAccessibility,
}: {
  showWakeLock?: boolean;
  showLocale?: boolean;
  showQualityLabel?: boolean;
  showNetworkStatus?: boolean;
  showInstall?: boolean;
  afterAccessibility?: ReactNode;
}) {
  const { t } = useAppLocale();
  const runtime = usePwaRuntime();
  return (
    <div data-testid="pwa-controls" data-senior-action-container="true" className="flex items-center gap-1" aria-label={t("pwa.status.label")}>
      {showLocale ? <LocaleSelector compact /> : null}
      <ThemeToggle />
      <AccessibilityModeToggle />
      {afterAccessibility}
      {showNetworkStatus ? <PwaNetworkStatus showLabel={showQualityLabel} /> : null}
      {showInstall && runtime.installAvailable ? (
        <button type="button" data-senior-action-tile="true" title={t("pwa.install")} onClick={() => void runtime.requestInstall()} className="grid h-10 w-10 place-items-center rounded-md hover:bg-stone-100">
          <Download className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only">{t("pwa.install")}</span>
        </button>
      ) : null}
      {showWakeLock && runtime.wakeLockSupported ? (
        <button data-testid="pwa-wake-control" data-senior-action-tile="true" type="button" aria-pressed={runtime.wakeLockActive} title={runtime.wakeLockActive ? t("pwa.wakeLock.disable") : t("pwa.wakeLock.enable")} onClick={() => void runtime.toggleWakeLock()} className={`grid h-10 w-10 place-items-center rounded-md border ${runtime.wakeLockActive ? "border-teal-600 bg-teal-50 text-teal-800" : "border-stone-300 bg-white text-stone-600"}`}>
          {runtime.wakeLockActive ? <Lightbulb className="h-4 w-4" /> : <LightbulbOff className="h-4 w-4" />}
          <span className="sr-only">{runtime.wakeLockActive ? t("pwa.wakeLock.active") : t("pwa.wakeLock.inactive")}</span>
        </button>
      ) : null}
    </div>
  );
}

export function PwaNetworkStatus({ showLabel = true, merchantHeader = false }: { showLabel?: boolean; merchantHeader?: boolean }) {
  const { t } = useAppLocale();
  const { quality, effectiveType } = usePwaRuntime();
  const tooltipId = useId();
  const [dismissed, setDismissed] = useState(false);
  const label = t(quality === "OFFLINE" ? "pwa.network.offline" : quality === "POOR" ? "pwa.network.poor" : "pwa.network.good");
  const Icon = quality === "OFFLINE" ? WifiOff : quality === "POOR" ? SignalLow : Signal;
  const color = quality === "OFFLINE" ? "text-red-700" : quality === "POOR" ? "text-amber-800" : "text-emerald-700";
  const description = effectiveType ? `${label} · ${effectiveType}` : label;
  const status = (
    <span
      data-testid="pwa-network-status"
      data-senior-action-tile="true"
      aria-label={label}
      role={merchantHeader ? "status" : undefined}
      tabIndex={merchantHeader ? 0 : undefined}
      title={merchantHeader ? undefined : description}
      aria-describedby={merchantHeader ? tooltipId : undefined}
      className={`inline-flex items-center gap-2 whitespace-nowrap text-xs font-semibold ${color} ${merchantHeader ? "h-11 min-w-11 justify-center rounded-md px-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-700" : "h-10 px-2"}`}
    >
      <Icon className="h-4 w-4 shrink-0" role={merchantHeader ? "img" : undefined} aria-label={merchantHeader ? label : undefined} aria-hidden={!merchantHeader} />
      {showLabel ? <span aria-hidden="true" className={merchantHeader ? "hidden 2xl:block" : "hidden xl:inline"}>{label}</span> : null}
    </span>
  );
  if (!merchantHeader) return status;
  return (
    <span
      className="group relative flex shrink-0"
      onMouseEnter={() => setDismissed(false)}
      onFocus={() => setDismissed(false)}
      onKeyDown={event => { if (event.key === "Escape") setDismissed(true); }}
    >
      {status}
      <span id={tooltipId} role="tooltip" className={`absolute right-0 top-full z-40 w-max whitespace-nowrap rounded-md border border-stone-200 bg-white px-2 py-1 text-xs text-stone-700 shadow-sm ${dismissed ? "hidden" : "invisible group-hover:visible group-focus-within:visible"}`}>
        {description}
      </span>
    </span>
  );
}
