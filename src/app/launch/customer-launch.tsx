"use client";

import { useId, useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogIn, QrCode, Store } from "lucide-react";
import { PwaInstallPrompt } from "@/app/launch/pwa-install-prompt";
import type { AppLocale } from "@/lib/app-locale";
import { customerLaunchMessages } from "@/lib/customer-launch-messages";
import {
  normalizeCustomerStoreIdentifier,
  readRecentCustomerStores,
  RECENT_CUSTOMER_STORES_KEY,
} from "@/lib/recent-customer-stores";

function subscribeToRecentStores() {
  return () => {};
}

function readRecentStoresSnapshot() {
  try {
    return window.localStorage.getItem(RECENT_CUSTOMER_STORES_KEY);
  } catch {
    return null;
  }
}

function emptyRecentStoresSnapshot() {
  return null;
}

export function CustomerLaunch({ locale }: { locale: AppLocale }) {
  const router = useRouter();
  const descriptionId = useId();
  const errorId = useId();
  const [identifier, setIdentifier] = useState("");
  const [error, setError] = useState(false);
  const [navigating, setNavigating] = useState(false);
  const recentStoresValue = useSyncExternalStore(
    subscribeToRecentStores,
    readRecentStoresSnapshot,
    emptyRecentStoresSnapshot,
  );
  const recentStores = useMemo(() => readRecentCustomerStores({
    getItem: () => recentStoresValue,
    setItem: () => {},
  }), [recentStoresValue]);
  const message = (key: keyof typeof customerLaunchMessages.messages["zh-TW"]) => (
    customerLaunchMessages.get(locale, key)
  );

  function openStore(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = normalizeCustomerStoreIdentifier(identifier);
    if (!normalized) {
      setError(true);
      return;
    }
    setError(false);
    setNavigating(true);
    router.push(`/store/${encodeURIComponent(normalized)}`);
  }

  return (
    <main className="min-h-screen bg-stone-50 px-4 py-6 text-stone-950 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-2xl">
        <header className="flex items-center gap-3">
          <Image src="/icons/stallorder-192.png" alt="" width={48} height={48} className="rounded-xl" />
          <div>
            <h1 className="text-2xl font-bold">{message("title")}</h1>
            <p className="mt-1 text-sm leading-6 text-stone-600">{message("subtitle")}</p>
          </div>
        </header>

        <div className="mt-6 space-y-4">
          <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <QrCode className="h-8 w-8 text-teal-700" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-semibold">{message("qrTitle")}</h2>
            <p className="mt-2 text-sm leading-6 text-stone-600">{message("qrDescription")}</p>
          </section>

          <PwaInstallPrompt locale={locale} />

          <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <Store className="h-8 w-8 text-teal-700" aria-hidden="true" />
            <form className="mt-3" noValidate onSubmit={openStore}>
              <label htmlFor="customer-store-code" className="block text-lg font-semibold">
                {message("codeLabel")}
              </label>
              <p id={descriptionId} className="mt-2 text-sm leading-6 text-stone-600">
                {message("codeDescription")}
              </p>
              <input
                type="text"
                id="customer-store-code"
                value={identifier}
                onChange={(event) => { setIdentifier(event.target.value); setError(false); }}
                aria-describedby={`${descriptionId}${error ? ` ${errorId}` : ""}`}
                aria-invalid={error}
                required
                maxLength={50}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                placeholder="AMING-01"
                className="mt-3 min-h-11 w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-base uppercase focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
              />
              {error ? <p id={errorId} role="alert" className="mt-2 text-sm text-red-700">{message("codeError")}</p> : null}
              <button
                type="submit"
                disabled={navigating}
                aria-busy={navigating}
                className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-md bg-teal-700 px-4 font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {message("codeSubmit")}
              </button>
            </form>
          </section>

          {recentStores.length > 0 ? (
            <nav aria-labelledby="recent-customer-stores" className="rounded-2xl border border-stone-200 bg-white p-5">
              <h2 id="recent-customer-stores" className="font-semibold">{message("recentTitle")}</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {recentStores.map((store) => (
                  <li key={store}>
                    <Link
                      href={`/store/${encodeURIComponent(store)}`}
                      className="inline-flex min-h-11 items-center rounded-md border border-stone-300 px-4 font-mono text-sm font-semibold text-teal-800 hover:border-teal-700 hover:bg-teal-50"
                    >
                      {store}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>

        <footer className="mt-6 border-t border-stone-200 pt-4">
          <Link href="/login" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-stone-700 hover:text-teal-800">
            <LogIn className="h-4 w-4" aria-hidden="true" />
            {message("merchantLogin")}
          </Link>
        </footer>
      </div>
    </main>
  );
}
