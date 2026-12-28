"use client";

import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { KeyRound, LogIn, X } from "lucide-react";
import { useAppLocale } from "@/components/locale-provider";
import type { AppMessageKey } from "@/lib/app-messages";

const oauthErrorMessageKeys: Record<string, AppMessageKey> = {
  "not-configured": "login.oauth.error.notConfigured",
  "rate-limited": "login.oauth.error.rateLimited",
  "start-failed": "login.oauth.error.startFailed",
  "callback-failed": "login.oauth.error.callbackFailed",
  "account-conflict": "login.oauth.error.accountConflict",
};

type LoginProvider = {
  provider: "GOOGLE" | "LINE" | "APPLE" | "MICROSOFT";
  label: string;
};

type LocalQaAccount = {
  label: string;
  email: string;
  password: string;
  nextPath?: string;
};

type LoginAudience = "MERCHANT" | "STAFF";

export function LoginForm({
  audience = "MERCHANT",
  nextPath,
  legacyGoogleEnabled,
  oauthOnly,
  passwordEnabled,
  oauthProviders,
  oauthError,
  localQaAccounts,
}: {
  audience?: LoginAudience;
  nextPath?: string;
  legacyGoogleEnabled: boolean;
  oauthOnly: boolean;
  passwordEnabled: boolean;
  oauthProviders: LoginProvider[];
  oauthError?: string;
  localQaAccounts?: LocalQaAccount[];
}) {
  const { t } = useAppLocale();
  const locationSearch = useSyncExternalStore(subscribeToLocation, readLocationSearch, () => "");
  const searchParams = new URLSearchParams(locationSearch);
  const requestedNext = searchParams.get("next");
  const requestedNextPath = nextPath ?? (
    requestedNext && requestedNext.length <= 500 ? requestedNext : undefined
  );
  const requestedOauthError = oauthError ?? searchParams.get("oauthError") ?? undefined;
  const urlError = requestedOauthError
    ? t(oauthErrorMessageKeys[requestedOauthError] ?? "login.oauth.error.fallback")
    : "";
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isClientReady = useSyncExternalStore(subscribeToClientReady, readClientReady, readServerNotReady);
  const passwordDialogRef = useRef<HTMLDialogElement>(null);
  const hasOAuthProvider = oauthProviders.length > 0 || legacyGoogleEnabled;
  const passwordAvailable = passwordEnabled && !oauthOnly;
  const titleKey = audience === "STAFF" ? "login.staff.title" : "login.title";
  const descriptionKey = audience === "STAFF" ? "login.staff.description" : "login.description";

  function openPasswordDialog() {
    setSubmissionError(null);
    if (!passwordDialogRef.current?.open) passwordDialogRef.current?.showModal();
  }

  function closePasswordDialog() {
    if (!isSubmitting) passwordDialogRef.current?.close();
  }

  async function authenticate(email: FormDataEntryValue | null, password: FormDataEntryValue | null, fallbackNextPath?: string) {
    setSubmissionError("");
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          email,
          password,
          next: requestedNextPath ?? fallbackNextPath,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        setSubmissionError(t(getLoginResponseMessageKey(response.status)));
        return;
      }
      if (!await waitForAuthenticatedSession()) {
        setSubmissionError(t("login.error.network"));
        return;
      }
      window.location.assign(result.next);
    } catch {
      setSubmissionError(t("login.error.network"));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    await authenticate(formData.get("email"), formData.get("password"));
  }

  return (
    <section
      aria-labelledby="login-title"
      aria-describedby="login-description"
      className="w-full min-w-0"
    >
      <div className="mb-4">
        <h1 id="login-title" className="text-2xl font-semibold tracking-tight">{t(titleKey)}</h1>
        <p id="login-description" className="mt-2 text-xs leading-5 text-stone-600">{t(descriptionKey)}</p>
      </div>
      {urlError ? <p role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-3 text-sm leading-6 text-red-700">{urlError}</p> : null}
      {localQaAccounts?.length ? (
        <div className="mb-5 rounded-md border border-teal-200 bg-teal-50 p-3">
          <p className="text-xs font-semibold text-teal-900">本機測試快速登入</p>
          <div data-testid="local-qa-login-grid" className="mt-2 grid grid-cols-2 gap-2">
            {localQaAccounts.map((account) => (
              <button key={account.email} type="button" disabled={!isClientReady || isSubmitting} onClick={() => void authenticate(account.email, account.password, account.nextPath)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-teal-300 bg-white px-3 text-sm font-semibold text-teal-900 hover:bg-teal-100 disabled:opacity-50">
                <LogIn className="h-4 w-4" />{account.label}
              </button>
            ))}
          </div>
          {submissionError ? <p role="alert" className="mt-3 text-sm text-red-700">{submissionError}</p> : null}
        </div>
      ) : null}
      {hasOAuthProvider ? (
        <>
          <div className="space-y-3">
            {oauthProviders.map((provider) => (
              <a
                key={provider.provider}
                href={`/api/auth/${provider.provider.toLowerCase()}/start${requestedNextPath ? `?next=${encodeURIComponent(requestedNextPath)}` : ""}`}
                className={provider.provider === "GOOGLE"
                  ? "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800"
                  : "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-900 hover:bg-stone-50"}
              >
                <LogIn className="h-4 w-4" />
                {t("login.oauth.useProvider", { provider: provider.label })}
              </a>
            ))}
            {legacyGoogleEnabled ? (
              <a href={`/auth/google${requestedNextPath ? `?next=${encodeURIComponent(requestedNextPath)}` : ""}`} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800"><LogIn className="h-4 w-4" />{t("login.oauth.useProvider", { provider: "Google" })}</a>
            ) : null}
          </div>
          <p className="mt-3 text-center text-xs leading-5 text-stone-600">
            {legacyGoogleEnabled && oauthProviders.length === 0
              ? t(audience === "STAFF" ? "login.staff.googleHint" : "login.oauth.legacyHint")
              : t("login.oauth.linkedHint")}
          </p>
        </>
      ) : null}
      {passwordAvailable ? (
        <>
          {hasOAuthProvider ? (
            <div className="my-3 flex items-center gap-3 text-xs text-stone-500">
              <span className="h-px flex-1 bg-stone-200" />
              <span>{t("login.otherMethods")}</span>
              <span className="h-px flex-1 bg-stone-200" />
            </div>
          ) : null}
          <button
            type="button"
            disabled={!isClientReady}
            onClick={openPasswordDialog}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-900 hover:bg-stone-50"
          >
            <KeyRound className="h-4 w-4" />
            {t("login.passwordButton")}
          </button>
        </>
      ) : null}
      {!passwordAvailable && !hasOAuthProvider ? (
        <p role="alert" className="mt-5 border-l-4 border-amber-500 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          {t("login.noProviders")}
        </p>
      ) : null}
      {passwordAvailable ? (
        <dialog
          ref={passwordDialogRef}
          aria-labelledby="password-login-title"
          aria-describedby="password-login-description"
          onCancel={(event) => {
            if (isSubmitting) event.preventDefault();
          }}
          className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl border border-stone-200 bg-white p-0 text-stone-950 shadow-2xl backdrop:bg-stone-950/70"
        >
          <form onSubmit={submit} className="px-[min(1.5rem,6vw)] py-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="password-login-title" className="text-xl font-semibold">{t("login.passwordDialog.title")}</h2>
                <p id="password-login-description" className="mt-1 text-sm text-stone-600">
                  {t("login.passwordDialog.description")}
                </p>
              </div>
              <button
                type="button"
                onClick={closePasswordDialog}
                disabled={isSubmitting}
                aria-label={t("login.passwordDialog.close")}
                title={t("login.passwordDialog.close")}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-stone-300 text-stone-700 hover:bg-stone-50 disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-5 space-y-4">
              <label className="block text-sm font-medium">
                {t("login.fields.email")}
                <input
                  name="email"
                  type="email"
                  autoComplete="username"
                  maxLength={120}
                  required
                  autoFocus
                  className="mt-1.5 w-full rounded-md border border-stone-300 px-3 py-2.5"
                />
              </label>
              <label className="block text-sm font-medium">
                {t("login.fields.password")}
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  maxLength={128}
                  required
                  className="mt-1.5 w-full rounded-md border border-stone-300 px-3 py-2.5"
                />
              </label>
            </div>
            {submissionError && !localQaAccounts?.length ? (
              <p role="alert" className="mt-4 text-sm text-red-700">{submissionError}</p>
            ) : null}
            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-stone-900 px-4 text-sm font-semibold text-white hover:bg-stone-800 disabled:opacity-50"
            >
              <LogIn className="h-4 w-4" />
              {isSubmitting ? t("login.status.submitting") : t("login.submit")}
            </button>
          </form>
        </dialog>
      ) : null}
    </section>
  );
}

async function waitForAuthenticatedSession() {
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const response = await fetch("/api/auth/me", {
      cache: "no-store",
      credentials: "same-origin",
    });
    if (response.ok) return true;
    await new Promise((resolve) => window.setTimeout(resolve, 40));
  }
  return false;
}

export function getLoginResponseMessageKey(status: number): AppMessageKey {
  if (status === 400) return "login.error.invalidFormat";
  if (status === 401) return "login.error.invalidCredentials";
  if (status === 403) return "login.error.authUnavailable";
  if (status === 429) return "login.error.rateLimited";
  return "login.error.generic";
}

function subscribeToLocation(callback: () => void) {
  window.addEventListener("popstate", callback);
  return () => window.removeEventListener("popstate", callback);
}

function readLocationSearch() {
  return window.location.search;
}

function subscribeToClientReady() {
  return () => undefined;
}

function readClientReady() {
  return true;
}

function readServerNotReady() {
  return false;
}
