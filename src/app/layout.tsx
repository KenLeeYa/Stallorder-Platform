import { headers } from "next/headers";
import { adminDisplayLocale } from "@/lib/app-locale";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import { RouteLocaleProvider } from "@/components/route-locale-provider";
import { NavigationStateManager } from "@/components/navigation-state-manager";
import { PwaRuntime } from "@/components/pwa-runtime";
import { VercelPerformanceMonitoring } from "@/components/vercel-performance-monitoring";
import { ClientExceptionReporter } from "@/components/client-exception-reporter";
import { getRequestAppLocale } from "@/lib/app-locale-server";
import { getAppMessage } from "@/lib/app-messages";
import { initializeThemeScript } from "@/lib/theme";
import { initializeAccessibilityModeScript } from "@/lib/accessibility-mode";
import { RecentCustomerStoreTracker } from "@/app/recent-customer-store-tracker";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

async function layoutLanguages() {
  const [request, headerStore] = await Promise.all([getRequestAppLocale(), headers()]);
  const adminPath = headerStore.get("x-stallorder-admin-return-path");
  const admin = adminPath === "/admin/billing" || adminPath === "/admin/health";
  return { request, locale: admin ? adminDisplayLocale(request).locale : request.locale };
}

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await layoutLanguages();
  const appName = getAppMessage(locale, "app.name");

  return {
    title: getAppMessage(locale, "app.metadata.title"),
    description: getAppMessage(locale, "app.metadata.description"),
    applicationName: appName,
    manifest: "/manifest.webmanifest",
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: appName,
    },
    icons: {
      icon: [
        { url: "/icons/stallorder-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icons/stallorder-512.png", sizes: "512x512", type: "image/png" },
      ],
      apple: [{ url: "/icons/stallorder-192.png", sizes: "192x192", type: "image/png" }],
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { locale, request } = await layoutLanguages();

  return (
    <html
      lang={locale}
      data-theme="light"
      data-interface-mode="standard"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <Script
          id="stallorder-theme-initializer"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: initializeThemeScript }}
        />
        <Script
          id="stallorder-accessibility-mode-initializer"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: initializeAccessibilityModeScript }}
        />
      </head>
      <body suppressHydrationWarning className="min-h-full bg-stone-50 text-stone-950">
        <a href="#main-content" className="skip-link">{getAppMessage(locale, "shell.skipToMain")}</a>
        <RouteLocaleProvider initialLocale={request.locale} hasLocaleCookie={request.hasLocaleCookie}>
          <PwaRuntime>
            <ClientExceptionReporter />
            <NavigationStateManager />
            <RecentCustomerStoreTracker />
            <div id="main-content" tabIndex={-1}>{children}</div>
          </PwaRuntime>
        </RouteLocaleProvider>
        {process.env.VERCEL === "1" ? <VercelPerformanceMonitoring /> : null}
      </body>
    </html>
  );
}
