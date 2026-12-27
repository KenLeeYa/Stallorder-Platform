import { useOperationsLocale } from "@/components/operations-locale";

export function BoardRefreshError({ message, busy, onRetry }: {
  message: string;
  busy: boolean;
  onRetry: () => void;
}) {
  const { t } = useOperationsLocale();
  return (
    <div className={message ? "mt-4 flex flex-wrap items-center gap-2 border-l-4 border-red-600 bg-red-50 px-4 py-2 text-sm text-red-800 print:hidden" : undefined}>
      <p role="alert" aria-live="polite" aria-atomic="true" className="flex-1">{message}</p>
      {message ? (
        <button type="button" disabled={busy} onClick={onRetry}
          className="min-h-11 min-w-11 rounded-md border border-current px-3 font-semibold disabled:opacity-50">
          {t("common.retry")}
        </button>
      ) : null}
    </div>
  );
}
