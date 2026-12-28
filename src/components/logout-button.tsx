"use client";

import { createPortal } from "react-dom";
import { SettingsFeedbackDialog } from "@/components/settings-feedback-dialog";
import { ConfirmActionButton } from "@/components/confirm-action-button";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { useAppLocale } from "@/components/locale-provider";
import { SessionKeepAlive } from "@/components/session-keep-alive";
import { invalidateOperationsAuthority } from "@/lib/operations-query";
import { csrfHeaders } from "@/lib/csrf-client";

export function LogoutButton({ offlineStallId }: { offlineStallId?: string } = {}) {
  const router = useRouter();
  const [offlineWarning, setOfflineWarning] = useState("");
  const { t } = useAppLocale();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);

  async function logout() {
    if (isSubmitting) return;
    setFailed(false);
    setIsSubmitting(true);
    try {
      if (offlineStallId) {
        const { getOfflineQueueSummary } = await import("@/offline/offline-operations");
        const summary = await getOfflineQueueSummary(offlineStallId).catch(() => null);
        if (summary && summary.pendingCount > 0) {
          setOfflineWarning(t("logout.offlinePending", { count: summary.pendingCount }));
          return;
        }
      }
      invalidateOperationsAuthority();
      const response = await fetch("/api/auth/logout", { method: "POST", headers: csrfHeaders() });
      if (!response.ok) {
        setFailed(true);
        return;
      }
      router.push("/login");
      router.refresh();
    } catch {
      setFailed(true);
    } finally {
      setIsSubmitting(false);
    }
  }

  const label = isSubmitting ? t("logout.progress") : t("logout.action");

  return (<>
    <SessionKeepAlive />
    <ConfirmActionButton
      confirmation={t("logout.confirm")}
      actionLabel={label}
      data-senior-action-tile="true"
      onAction={logout}
      disabled={isSubmitting}
      title={label}
      aria-label={label}
      className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-stone-300 bg-white disabled:opacity-50"
    >
      <LogOut aria-hidden="true" className="h-4 w-4" />
      <span className="sr-only">{label}</span>
    </ConfirmActionButton>
    {failed ? <p role="alert" className="fixed inset-x-4 bottom-4 z-50 mx-auto w-fit max-w-sm rounded-md bg-red-800 px-4 py-3 text-sm text-white shadow-lg">{t("logout.failed")}</p> : null}
    {offlineWarning ? createPortal(<SettingsFeedbackDialog kind="error" message={offlineWarning} onClose={() => setOfflineWarning("")} />, document.body) : null}
  </>);
}
