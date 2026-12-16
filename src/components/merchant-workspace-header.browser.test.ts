import { afterAll, beforeAll, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import tailwind from "@tailwindcss/postcss";
import postcss from "postcss";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { getAppMessage } from "@/lib/app-messages";

const displayName = "Alexandra 陳怡安 — Merchant Operations and Customer Experience";
const screenshots = process.env.MERCHANT_HEADER_SCREENSHOTS;
const baseline = screenshots && process.env.MERCHANT_HEADER_BASELINE;
const icons = { GOOD: "signal", POOR: "signal-low", OFFLINE: "wifi-off" } as const;
const keys = { GOOD: "pwa.network.good", POOR: "pwa.network.poor", OFFLINE: "pwa.network.offline" } as const;
type Quality = keyof typeof icons;
type Locale = "zh-TW" | "en";

const cases = (["zh-TW", "en"] as const).flatMap(locale =>
  ([320, 390, 768, 1280, 1920]).flatMap(width =>
    (width === 1920 ? [100, 110, 125, 150, 175] : [100]).flatMap(zoom =>
      (Object.keys(icons) as Quality[]).map(quality => ({ locale, width, zoom, quality })),
    ),
  ),
);

let browser: Browser;
let javascript: string;
let css: string;

beforeAll(async () => {
  const stylesheet = path.resolve("src/app/globals.css");
  const source = baseline ? `\n@source "${path.join(baseline, "src/components").replaceAll("\\", "/")}";` : "";
  const globals = await readFile(stylesheet, "utf8");
  const compiled = await postcss([tailwind()]).process(globals + source, { from: stylesheet });
  // Supply the root layout's Geist font from the pinned Next package, without fetching Google Fonts.
  const geist = await readFile(require.resolve("next/dist/next-devtools/server/font/geist-latin.woff2"));
  css = `${compiled.css}\n@font-face{font-family:Geist;src:url(data:font/woff2;base64,${geist.toString("base64")}) format("woff2");font-weight:100 900}:root{--font-geist-sans:Geist,Arial,sans-serif}`;
  const result = await build({
    stdin: {
      contents: `import { createRoot } from "react-dom/client";
        import { MessageTestProvider } from "./src/test/message-test-provider";
        import { MerchantWorkspaceHeader } from "./src/components/merchant-workspace-header";
        const stall = { id: "stall", organizationId: "org", slug: "stall", name: "Market", isActive: true, roles: ["ORGANIZATION_OWNER"] };
        const workspace = { id: "org", slug: "market", businessName: "Market", roles: ["ORGANIZATION_OWNER"],
          operatingMode: "SINGLE_STALL", merchantSetupState: "COMPLETED", canUseAllStalls: true, stalls: [stall] };
        const root = createRoot(document.getElementById("root"));
        window.renderHeader = quality => {
          window.quality = quality;
          root.render(<MessageTestProvider initialLocale={document.documentElement.lang}>
            <MerchantWorkspaceHeader workspaces={[workspace]} routeContext={{ organizationId: "org", stallId: null }}
              displayName={${JSON.stringify(displayName)}} showBilling showPayments showGrowth showSupply />
          </MessageTestProvider>);
        };`,
      resolveDir: process.cwd(), loader: "tsx",
    },
    bundle: true, write: false, format: "iife", jsx: "automatic", minify: true,
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [{
      name: "offline-header-fixture",
      setup(b) {
        const seams: Record<string, string> = {
          "next/link": `import { createContext, useContext, useState } from "react";
            const Pending = createContext(false);
            export function useLinkStatus(){ return {pending:useContext(Pending)}; }
            export default function Link(props) {
              const [pending, set] = useState(false);
              return <Pending.Provider value={pending}><a {...props} onClick={e=>{ e.preventDefault(); set(true); window.finishNavigation=()=>set(false); }} /></Pending.Provider>;
            }`,
          "next/navigation": "export const usePathname = () => '/merchant'; export const useRouter = () => ({});",
          "@/components/session-keep-alive": "export const SessionKeepAlive = () => null;",
          "@/components/pwa-runtime": "export const usePwaRuntime = () => ({quality: window.quality, effectiveType: window.quality === 'OFFLINE' ? null : '4g', installAvailable: true});",
        };
        b.onResolve({ filter: /^(next\/|@\/components\/)/ }, args =>
          Object.hasOwn(seams, args.path) ? { path: args.path, namespace: "fixture" } : undefined,
        );
        b.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({
          contents: seams[args.path], loader: "tsx", resolveDir: process.cwd(),
        }));
        if (baseline) {
          b.onLoad({ filter: /[\\/](merchant-workspace-header|pwa-controls)\.tsx$/ }, async args => ({
            contents: await readFile(path.join(baseline, path.relative(process.cwd(), args.path)), "utf8"),
            resolveDir: path.dirname(args.path), loader: "tsx",
          }));
        }
      },
    }],
  });
  javascript = result.outputFiles[0].text;
  if (screenshots) await mkdir(screenshots, { recursive: true });
  browser = await chromium.launch();
}, 60_000);

afterAll(async () => { await browser?.close(); }, 30_000);

async function render(page: Page, quality: Quality, locale: Locale) {
  await page.evaluate(q => (window as unknown as { renderHeader(q: Quality): void }).renderHeader(q), quality);
  await page.getByTestId("pwa-network-status").and(page.locator(`[aria-label="${getAppMessage(locale, keys[quality])}"]`)).waitFor();
}

it.each(cases)("$locale $width z$zoom $quality", async ({ locale, width, zoom, quality }) => {
  // Browser zoom changes both the CSS viewport and the number of device pixels per CSS pixel.
  const viewport = { width: Math.round(width * 100 / zoom), height: Math.round(800 * 100 / zoom) };
  const page = await browser.newPage({ viewport, deviceScaleFactor: zoom / 100, locale, serviceWorkers: "block" });
  try {
    await page.context().route("**/*", route => route.abort());
    await page.setContent(`<!doctype html><html lang="${locale}"><head><meta charset="utf-8"></head><body><div id="root"></div></body></html>`);
    await page.addStyleTag({ content: css });
    await page.addScriptTag({ content: javascript });
    await render(page, quality, locale);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const header = page.getByTestId("merchant-workspace-header");
    const status = header.getByTestId("pwa-network-status");
    const label = getAppMessage(locale, keys[quality]);
    if (screenshots) {
      const name = `${baseline ? "before" : "after"}-${locale}-${width}-z${zoom}${quality === "GOOD" ? "" : "-" + quality.toLowerCase()}`;
      await page.screenshot({ path: path.join(screenshots, name + ".png"), clip: { x: 0, y: 0, width: viewport.width, height: 170 } });
      if (baseline) {
        const measurement = await status.evaluate(el => {
          const text = el.querySelector("span")!;
          return { width: el.clientWidth, labelWidth: text.clientWidth, labelHeight: text.offsetHeight, lineHeight: getComputedStyle(text).lineHeight };
        });
        console.info(name, JSON.stringify(measurement));
      }
    }

    expect(await header.evaluate(el => el.scrollWidth)).toBeLessThanOrEqual(await header.evaluate(el => el.clientWidth));
    const navigation = header.getByTestId("merchant-function-navigation-desktop");
    if (await navigation.isVisible()) {
      expect(await navigation.evaluate(nav => nav.firstElementChild!.getBoundingClientRect().left >= nav.getBoundingClientRect().left)).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await header.getByRole("status", { name: label, exact: true }).count()).toBe(1);
    expect(await status.getByRole("img", { name: label, exact: true }).count()).toBe(1);
    expect(await status.locator(`svg.lucide-${icons[quality]}`).count()).toBe(1);
    const text = status.getByText(label, { exact: true });
    expect(await text.isVisible()).toBe(viewport.width >= 1536);
    if (await text.isVisible()) {
      expect(await text.evaluate(el => el.clientWidth >= el.scrollWidth && el.getBoundingClientRect().height <= parseFloat(getComputedStyle(el).lineHeight))).toBe(true);
    }
    const identity = header.getByTitle(displayName, { exact: true });
    expect(await identity.count()).toBe(1);
    expect(await identity.isVisible()).toBe(viewport.width >= 1024);
    if (await identity.isVisible()) {
      expect(await identity.evaluate(el => el.clientWidth > 0 && el.scrollWidth <= el.clientWidth)).toBe(true);
      // CSS ellipsis requires intrinsic text overflow inside the bounded name container.
      const truncated = identity.getByText(displayName, { exact: true });
      expect(await truncated.evaluate(el => {
        const style = getComputedStyle(el);
        return el.scrollWidth > el.clientWidth && style.textOverflow === "ellipsis" &&
          style.whiteSpace === "nowrap" && style.overflowX === "hidden" && el.getBoundingClientRect().height <= parseFloat(style.lineHeight);
      })).toBe(true);
    }
    const undersized = await page.locator("#root :is(a[href],button,select,[tabindex='0']):visible").evaluateAll(nodes =>
      nodes.flatMap(el => {
        const { width, height } = el.getBoundingClientRect();
        return width < 44 || height < 44 ? [{ element: el.outerHTML.slice(0, 100), width, height }] : [];
      }),
    );
    expect(undersized).toEqual([]);
    expect(await status.evaluate(el => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    })).toBe(true);

    const tooltip = page.getByRole("tooltip");
    const description = quality === "OFFLINE" ? label : `${label} · 4g`;
    expect(await tooltip.isVisible()).toBe(false);
    await status.hover();
    await tooltip.waitFor();
    expect(await tooltip.innerText()).toBe(description);
    await page.mouse.move(0, 169);
    await tooltip.waitFor({ state: "hidden" });
    await status.focus();
    await page.keyboard.press("Shift+Tab");
    await tooltip.waitFor({ state: "hidden" });
    await page.keyboard.press("Tab");
    await tooltip.waitFor();
    expect(await status.evaluate(el => el.matches(":focus-visible"))).toBe(true);
    expect(await tooltip.evaluate(el => {
      const r = el.getBoundingClientRect();
      return r.left >= 0 && r.right <= innerWidth && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    })).toBe(true);
    await page.keyboard.press("Escape");
    await tooltip.waitFor({ state: "hidden" });
    expect(await status.evaluate(el => el.matches(":focus-visible"))).toBe(true);
    await page.keyboard.press("Tab");
    await tooltip.waitFor({ state: "hidden" });
    const nextQuality = quality === "OFFLINE" ? "GOOD" : "OFFLINE";
    await render(page, nextQuality, locale);
    expect(await header.getByRole("status", { name: getAppMessage(locale, keys[nextQuality]), exact: true }).count()).toBe(1);
  } finally {
    await page.close();
  }
}, 20_000);

it("marks only the pending merchant destination and clears its indicator on completion", async () => {
  const page = await browser.newPage({viewport:{width:1440,height:900}});
  try {
    await page.setContent('<html lang="zh-TW"><body><div id="root"></div></body></html>');
    await page.addStyleTag({content:css});
    await page.addScriptTag({content:javascript});
    await render(page,"GOOD","zh-TW");
    const nav = page.getByTestId("merchant-function-navigation-desktop");
    const link = nav.locator('a[href*="/reports/overview"]');
    await link.click();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
    expect(await link.locator('[aria-busy="true"]').count()).toBe(1);
    expect(await nav.locator('[aria-busy="true"]').count()).toBe(1);
    await page.evaluate("window.finishNavigation()");
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
    expect(await nav.locator('[aria-busy="true"]').count()).toBe(0);
  } finally { await page.close(); }
});
