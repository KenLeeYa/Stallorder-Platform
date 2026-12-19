"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { rememberRecentCustomerStore } from "@/lib/recent-customer-stores";

export function RecentCustomerStoreTracker() {
  const pathname = usePathname();

  useEffect(() => {
    const match = /^\/store\/([^/]+)$/.exec(pathname);
    if (!match) return;
    const frame = window.requestAnimationFrame(() => {
      if (!document.querySelector('[data-testid="storefront-mode-nav"]')) return;
      try {
        rememberRecentCustomerStore(window.localStorage, decodeURIComponent(match[1]));
      } catch {
        return undefined;
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pathname]);
  return null;
}
