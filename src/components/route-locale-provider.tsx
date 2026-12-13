"use client";

import { usePathname } from "next/navigation";
import { LocaleProvider, type LocaleProviderProps } from "@/components/locale-provider";

export function RouteLocaleProvider(props: LocaleProviderProps) {
  const pathname = usePathname();
  return <LocaleProvider {...props} admin={pathname === "/admin" || pathname?.startsWith("/admin/")} />;
}
