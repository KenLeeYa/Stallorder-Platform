"use client";

import { useState, useSyncExternalStore } from "react";
import { Download, Share } from "lucide-react";
import { usePwaRuntime } from "@/components/pwa-runtime";
import type { AppLocale } from "@/lib/app-locale";
import { customerLaunchMessages } from "@/lib/customer-launch-messages";
import {
  dismissPwaInstallPrompt,
  isPwaInstallPromptDismissed,
  PWA_INSTALL_DISMISSAL_KEY,
  resolvePwaInstallPromptMode,
} from "@/lib/pwa-install-preference";

type PromptMode = ReturnType<typeof resolvePwaInstallPromptMode>;

function subscribeToInstallState() {
  return () => {};
}

function emptyInstallState() {
  return null;
}

export function PwaInstallPrompt({ locale }: { locale: AppLocale }) {
  const { installAvailable, requestInstall } = usePwaRuntime();
  const [dismissedNow, setDismissedNow] = useState(false);
  const [pending, setPending] = useState(false);
  const [installError, setInstallError] = useState(false);
  const dismissedUntilValue = useSyncExternalStore(
    subscribeToInstallState,
    () => {
      try {
        return window.localStorage.getItem(PWA_INSTALL_DISMISSAL_KEY);
      } catch {
        return null;
      }
    },
    emptyInstallState,
  );
  const mode = useSyncExternalStore(
    subscribeToInstallState,
    (): PromptMode => resolvePwaInstallPromptMode({
      installAvailable,
      userAgent: navigator.userAgent,
      maxTouchPoints: navigator.maxTouchPoints ?? 0,
      standalone: window.matchMedia("(display-mode: standalone)").matches
        || (navigator as Navigator & { standalone?: boolean }).standalone === true,
    }),
    emptyInstallState,
  );
  const message = (key: keyof typeof customerLaunchMessages.messages["zh-TW"]) => (
    customerLaunchMessages.get(locale, key)
  );

  const dismissed = dismissedNow || isPwaInstallPromptDismissed({
    getItem: () => dismissedUntilValue,
    setItem: () => {},
  });

  if (!mode || dismissed) return null;
  const title = message(mode === "native" ? "installTitle" : "iosTitle");

  function dismiss() {
    dismissPwaInstallPrompt(window.localStorage);
    setDismissedNow(true);
  }

  async function install() {
    setPending(true);
    setInstallError(false);
    try {
      const accepted = await requestInstall();
      if (!accepted) dismiss();
    } catch {
      setInstallError(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <section role="region" aria-label={title} className="rounded-2xl border border-teal-200 bg-teal-50 p-4">
      <div className="flex items-start gap-3">
        {mode === "native"
          ? <Download className="mt-0.5 h-5 w-5 shrink-0 text-teal-800" aria-hidden="true" />
          : <Share className="mt-0.5 h-5 w-5 shrink-0 text-teal-800" aria-hidden="true" />}
        <div className="min-w-0">
          <h2 className="font-semibold text-teal-950">{title}</h2>
          <p className="mt-1 text-sm leading-6 text-teal-900">
            {message(mode === "native" ? "installDescription" : "iosDescription")}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {mode === "native" ? (
          <button
            type="button"
            disabled={pending}
            aria-busy={pending}
            onClick={() => void install()}
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
          >
            {message("installAction")}
          </button>
        ) : null}
        <button
          type="button"
          onClick={dismiss}
          className="inline-flex min-h-11 items-center justify-center rounded-md border border-teal-700 bg-white px-4 text-sm font-semibold text-teal-800 hover:bg-teal-100"
        >
          {message("installDismiss")}
        </button>
      </div>
      {installError ? <p role="alert" className="mt-2 text-sm text-red-700">{message("installError")}</p> : null}
    </section>
  );
}
