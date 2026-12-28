import { chromium, type Browser, type Page } from "@playwright/test";
import { qrOrderMessages } from "@/lib/qr-order-i18n";
import tailwind from "@tailwindcss/postcss";
import { build } from "esbuild";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Viewport } from "next";
import { createDefaultViewport } from "next/dist/lib/metadata/default-metadata";
import { createViewportElements } from "next/dist/lib/metadata/metadata-elements";
import postcss from "postcss";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const root = process.cwd();
const originals = process.env.VIEWPORT_ORIGINALS;
const screenshots = process.env.VIEWPORT_SCREENSHOTS;
const themes = ["light", "dark"] as const;
const insets = { top: 47, bottom: 34, left: 0, right: 0 };

let browser: Browser;
let css: string;
let bundle: string;

beforeAll(async () => {
  const globalCss = path.resolve("src/app/globals.css");
  const source = path.join(originals ?? root, "src/app/globals.css");
  // Utilities used only by the original JSX must also exist in its CSS bundle.
  const preimageSources = originals ? "\n@source " + JSON.stringify(path.join(originals, "src").split(path.sep).join("/")) + ";" : "";
  css = (await postcss([tailwind({ base: root, optimize: false })])
    .process(readFileSync(source, "utf8") + preimageSources, { from: globalCss })).css;
  const result = await build({
    entryPoints: ["src/test/viewport-browser-fixture.jsx"], bundle: true, write: false,
    format: "iife", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" },
    plugins: [{ name: "isolated-ui", setup(b) {
      // Only the viewport export is needed from the server layout.
      b.onResolve({ filter: /.*/ }, a => /[/\\]app[/\\]layout\.tsx$/.test(a.importer)
        ? { path: a.path, namespace: "layout-dependency" } : undefined);
      b.onLoad({ filter: /.*/, namespace: "layout-dependency" }, () => ({
        contents: "module.exports = { Geist: () => ({}), Geist_Mono: () => ({}) };",
      }));
      const seams: Record<string, string> = {
        "next/dynamic": "export default () => () => null;",
        "@/components/staff-push-controls": "export const StaffPushControls=()=>null;",
        "@/components/stall-catalog-settings": "export const StallCatalogSettings=()=>null;",
        "next/link": "export const useLinkStatus = () => ({pending:false}); export default function Link({ href, children, ...props }) { return <a href={href} {...props}>{children}</a> }",
        "next/navigation": 'export const usePathname=()=>"/merchant/dashboard", useRouter=()=>({}), useSearchParams=()=>new URLSearchParams();',
        "@/components/pwa-controls": "export const PwaControls=({afterAccessibility})=>afterAccessibility ?? null; export const PwaNetworkStatus=()=>null;",
        "@/components/work-mode-switcher": "export const WorkModeSwitcher=()=>null;",
        "@/components/operations-query-provider": "export const useOperationsAuthority=()=>({scope:{}}), useOptionalOperationsAuthority=()=>null;",
        "@tanstack/react-query": 'export const queryOptions=x=>x, hashKey=JSON.stringify; export const useQuery=()=>({data:{rows:[{id:"sample",applicationNumber:"QA-001",merchantName:"今日便當",status:"PENDING_REVIEW",businessType:"NIGHT_MARKET_STALL",riskLevel:"LOW"}],pagination:{page:1,total:1,totalPages:1}}});',
      };
      b.onResolve({ filter: /.*/ }, a => Object.hasOwn(seams, a.path) ? { path: a.path, namespace: "fixture" } : undefined);
      b.onLoad({ filter: /.*/, namespace: "fixture" }, a => ({ contents: seams[a.path], loader: "jsx", resolveDir: root }));
      // Expose the actual module-private shells to this bundle so a financial transaction,
      // printer, or catalog import is unnecessary for measuring a header and footer.
      const shells: Record<string, string> = {
        "staff-order-board-presentation.tsx": "StaffOrderBoardToolbar",
        "operating-profit-dashboard.tsx": "ExpenseCorrectionDialog",
        "supply-lite-manager.tsx": "SupplyActionDialog",
        "shared-catalog-manager.tsx": "Editor",
      };
      b.onLoad({ filter: /\.tsx?$/ }, a => {
        const original = originals && path.join(originals, path.relative(root, a.path));
        const shell = shells[path.basename(a.path)];
        if (!shell && !(original && existsSync(original))) return;
        const input = original && existsSync(original) ? original : a.path;
        const contents = readFileSync(input, "utf8") + (shell ? "\nexport { " + shell + " };" : "");
        return { contents, loader: a.path.endsWith("tsx") ? "tsx" : "ts", resolveDir: path.dirname(a.path) };
      });
    } }],
  });
  bundle = result.outputFiles[0].text;
  browser = await chromium.launch();
}, 60_000);
afterAll(async () => { await browser?.close(); });

async function mount(screen: string, theme: string, width = 390, locale = "zh-TW") {
  const page = await browser.newPage({ viewport: { width, height: 844 }, locale: "zh-TW", colorScheme: theme as "light" | "dark" });
  page.setDefaultTimeout(4000);
  page.on("pageerror", error => console.error(error.message));
  await page.context().route("**/*", r => r.abort());
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: width >= 1024 ? {} : insets });
  await page.setContent('<!doctype html><html lang="' + locale + '" data-theme="' + theme + '" data-interface-mode="' +
    (screen === "merchant" ? "senior" : "standard") + '"><body data-screen="' + screen +
    '" class="bg-stone-50 text-stone-950"><div id="root"></div></body></html>');
  await page.addStyleTag({ content: css });
  await page.evaluate(screenName => {
    Object.defineProperty(document, "cookie", { get: () => "", set: () => {} });
    // about:blank has an opaque origin. Give isolated components tab-local storage.
    for (const name of ["localStorage", "sessionStorage"]) {
      const entries = new Map<string, string>();
      Object.defineProperty(window, name, { value: { getItem: (key: string) => entries.get(key) ?? null,
        setItem: (key: string, value: string) => entries.set(key, value), removeItem: (key: string) => entries.delete(key) } });
    }
    if (screenName === "offline") Object.defineProperty(navigator, "onLine", { value: false });
    if (screenName === "update") Object.defineProperty(navigator, "serviceWorker", {
      value: Object.assign(new EventTarget(), { controller: {}, register: async () => Object.assign(new EventTarget(), {
        waiting: { postMessage() {} }, update: async () => {},
      }) }),
    });
  }, screen);
  await page.addScriptTag({ content: bundle });
  const viewport = await page.evaluate(() => (window as Window & { stallorderViewport?: Omit<Viewport, "themeColor"> }).stallorderViewport);
  const meta = renderToStaticMarkup(createViewportElements({ ...createDefaultViewport(), ...viewport }));
  await page.evaluate(html => document.head.insertAdjacentHTML("beforeend", html), meta);
  return page;
}

async function capture(page: Page, theme: string, name: string) {
  if (!screenshots) return;
  mkdirSync(screenshots, { recursive: true });
  await page.screenshot({ path: path.join(screenshots, (originals ? "before-" : "after-") + theme + "-" + name + ".png") });
}

describe.each(themes)("%s theme", theme => {
  it("resolves plain borders and dividers to the theme token and preserves explicit colors", async () => {
    const page = await mount("admin", theme, 1280);
    try {
      await page.locator("tbody tr").waitFor();
      await capture(page, theme, "admin-table");
      const colors = await page.evaluate(() => {
        const probe = document.createElement("div");
        probe.innerHTML = '<i class="border"></i><div class="divide-y"><i></i><i></i></div><i class="border border-stone-300"></i><i class="border-2 border-current border-t-transparent animate-spin"></i><button class="border border-teal-700">probe</button>';
        document.body.append(probe);
        const style = (selector: string) => getComputedStyle(probe.querySelector(selector)!);
        const measure = (value: string) => { probe.style.color = value; return getComputedStyle(probe).color; };
        probe.querySelector("button")!.focus();
        const explicit = [style("button").outlineColor, style(".border-stone-300").borderTopColor, style(".animate-spin").borderRightColor, style(".animate-spin").borderTopColor, style("button").borderTopColor];
        const expectedExplicit = [measure("color-mix(in srgb, var(--focus-ring) 72%, transparent)"), measure("var(--color-stone-300)"), getComputedStyle(document.body).color, "rgba(0, 0, 0, 0)", measure("var(--color-teal-700)")];
        probe.style.removeProperty("color");
        const plain = [style("i.border").borderTopColor, style(".divide-y i").borderBottomColor,
          ...["tbody tr", "select", ".border-y", "tbody a"].map(s => getComputedStyle(document.querySelector(s)!).borderTopColor)];
        const token = measure("var(--field-border)");
        return { plain, token, explicit, expectedExplicit };
      });
      console.info(theme, JSON.stringify(colors));
      expect(colors.explicit).toEqual(colors.expectedExplicit);
      expect(colors.token).toBe(theme === "light" ? "rgb(214, 211, 209)" : "rgb(120, 113, 108)");
      expect(colors.plain).toEqual(Array(6).fill(colors.token));
    } finally { await page.close(); }
  });

  it("keeps the sticky merchant navigation and the open action menu within the safe area", async () => {
    const page = await mount("merchant", theme);
    try {
      const launcher = page.getByTestId("senior-action-menu-launcher");
      await launcher.waitFor();
      await page.evaluate(() => { document.querySelector("#root")!.setAttribute("style", "min-height:200vh"); window.scrollTo(0, 400); });
      await page.waitForFunction(() => scrollY > 0);
      const navTop = (await launcher.boundingBox())!.y;
      await launcher.click();
      const dialog = page.getByRole("dialog", { name: "商戶功能" });
      await dialog.waitFor();
      await capture(page, theme, "merchant-actions-390");
      const box = (await dialog.boundingBox())!;
      console.info(theme, "merchant geometry", { navTop, top: box.y, bottom: box.y + box.height });
      expect(navTop).toBeGreaterThanOrEqual(47);
      expect(box.y).toBeGreaterThanOrEqual(47);
      expect(box.y + box.height).toBeLessThanOrEqual(810);
    } finally { await page.close(); }
  });

  it("keeps the QR cart summary, checkout action and back-to-top control accessible", async () => {
    const page = await mount("consumer", theme);
    try {
      const summary = page.getByTestId("qr-mobile-cart-summary");
      await summary.waitFor();
      await capture(page, theme, "consumer-bottom-390");
      const bottom = await summary.locator("strong").evaluate(el => el.getBoundingClientRect().bottom);
      const summaryTop = (await summary.boundingBox())!.y;
      const arrow = (await page.getByTestId("qr-back-to-top").boundingBox())!;
      await summary.click();
      const cart = page.getByTestId("qr-cart-panel");
      await cart.waitFor();
      const proceed = cart.getByRole("button", { name: qrOrderMessages["zh-TW"].continueToCheckout, exact: true });
      const lastAction = (await proceed.boundingBox())!;
      await proceed.click();
      await page.getByTestId("qr-checkout-panel").waitFor();
      await capture(page, theme, "consumer-checkout-390");
      console.info(theme, "consumer geometry", { bottom, summaryTop, arrowBottom: arrow.y + arrow.height, actionBottom: lastAction.y + lastAction.height });
      expect(bottom).toBeLessThanOrEqual(810);
      expect(lastAction.y + lastAction.height).toBeLessThanOrEqual(810);
      expect(arrow.y + arrow.height).toBeLessThanOrEqual(summaryTop);
    } finally { await page.close(); }
  });
});

it("renders the root viewport without restricting zoom", async () => {
  const page = await mount("admin", "light");
  try {
    const viewport = await page.locator('meta[name="viewport"]').getAttribute("content");
    expect(viewport?.split(/,\s*/).sort()).toEqual(["initial-scale=1", "viewport-fit=cover", "width=device-width"]);
  } finally { await page.close(); }
});

it.each(["admin", "kitchen", "storefront", "staff", "offline", "update"])("keeps the %s header below the notch when scrolling", async screen => {
  const page = await mount(screen, "light");
  try {
    const header = screen === "offline" || screen === "update" ? page.getByRole("status").first() : page.locator("header").first();
    await header.waitFor();
    await page.evaluate(() => { document.querySelector("#root")!.setAttribute("style", "min-height:200vh"); window.scrollTo(0, 350); });
    await page.waitForFunction(() => scrollY > 0);
    const bounds = (await header.boundingBox())!;
    expect(bounds.y).toBeGreaterThanOrEqual(47);
    if (screen === "storefront") {
      const offset = await page.getByTestId("qr-category-navigation").evaluate(el => parseFloat(getComputedStyle(el).top));
      expect(offset).toBe(bounds.y + bounds.height);
    }
  } finally { await page.close(); }
});

it("keeps the QR product options header and pinned footer in the safe area", async () => {
  const page = await mount("customize", "light");
  try {
    const sheet = page.getByTestId("qr-product-configuration");
    await sheet.waitFor();
    expect((await sheet.boundingBox())!.y).toBeGreaterThanOrEqual(47);
    expect(await sheet.locator("footer button").last().evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(810);
  } finally { await page.close(); }
});

it.each(Object.keys(qrOrderMessages))("shows the full set action at 320px in %s", async locale => {
  const page = await mount("meal", "light", 320, locale);
  try {
    await page.setViewportSize({ width: 320, height: 568 });
    const action = page.locator("#qr-product-action-set");
    expect(await action.textContent()).toBe(qrOrderMessages[locale as keyof typeof qrOrderMessages].addToCart);
    expect(await action.locator("span").evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await action.click({ trial: true });
  } finally { await page.close(); }
});

it.each([[568, 320], [667, 320], [1440, 844]])("keeps QR options and add-to-cart reachable at %i×%i", async (width, height) => {
  const page = await mount("customize", "light", width);
  try {
    await page.setViewportSize({ width, height });
    // Reproduce browsers where inline-size query containers imply layout containment.
    await page.addStyleTag({ content: '[class~="@container"] { contain: layout }' });
    const sheet = page.getByTestId("qr-product-configuration");
    const overlay = await sheet.locator("..").boundingBox();
    expect(overlay).toMatchObject({ x: 0, y: 0, width, height });
    const footer = sheet.locator("footer");
    const add = footer.locator("button").last();
    const initial = (await add.boundingBox())!;
    const option = sheet.getByTestId("qr-configurator-option").last();
    await option.scrollIntoViewIfNeeded();
    const last = (await option.boundingBox())!;
    expect(last.y).toBeGreaterThanOrEqual(width >= 1024 ? 0 : insets.top);
    expect(last.y + last.height).toBeLessThanOrEqual((await footer.boundingBox())!.y);
    const bounds = (await add.boundingBox())!;
    expect(bounds.y).toBeCloseTo(initial.y);
    expect(bounds.y).toBeGreaterThanOrEqual(0);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(height);
    await add.click({ trial: true });
  } finally { await page.close(); }
});

it.each([320, 390, 768, 844])("keeps QR names and controls readable at %ipx", async width => {
  const page = await mount("storefront", "light", width);
  try {
    if (width === 844) await page.setViewportSize({ width, height: 390 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect((await page.locator("#qr-product-rice h3").first().boundingBox())!.width).toBeGreaterThanOrEqual(120);
    expect((await page.getByTestId("qr-category-navigation").locator("a").first().boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const toggle = (await page.getByTestId("theme-toggle").boundingBox())!;
    expect(Math.min(toggle.width, toggle.height)).toBeGreaterThanOrEqual(44);
    if (width === 768) {
      const title = page.locator("#qr-product-rice h3").first();
      await title.evaluate(el => { el.textContent = "招牌炭烤雞腿便當搭配季節限定蔬菜"; });
      expect(await title.evaluate(el => el.clientHeight <= parseFloat(getComputedStyle(el).lineHeight))).toBe(true);
      const line = page.getByTestId("qr-cart-line").first();
      const name = line.locator("h3");
      await name.evaluate(el => { el.textContent = "ExtraLongSignatureChickenSandwichWithFries"; });
      expect(await name.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
      const amount = line.locator("strong");
      await amount.evaluate(el => { el.textContent = "NT$ 1,234,567"; });
      expect(await amount.evaluate(el => el.clientHeight <= parseFloat(getComputedStyle(el).lineHeight))).toBe(true);
    }
    if (width >= 768) {
      await page.addStyleTag({ content: "body { padding-bottom: 120vh }" });
      const heading = page.getByTestId("qr-checkout-panel").locator("h3").first();
      await heading.evaluate(el => el.scrollIntoView());
      const nav = (await page.getByTestId("storefront-mode-nav").boundingBox())!;
      expect((await heading.boundingBox())!.y).toBeGreaterThanOrEqual(nav.y + nav.height);
    }
  } finally { await page.close(); }
});

it.each([320, 390, 768, 844, 1440])("fits the staff delivery time choices at %ipx", async width => {
  const page = await mount("composer", "light", width);
  try {
    await page.getByRole("button", { name: "外送", exact: true }).click();
    const scheduled = page.getByText("指定送達時間", { exact: true });
    expect(await scheduled.evaluate(label => {
      const range = document.createRange();
      range.selectNodeContents(label.lastChild!);
      return range.getClientRects().length;
    })).toBe(1);
    await scheduled.click();
    await page.getByTestId("staff-delivery-fulfillment-time-fields").waitFor();
    expect(await page.getByTestId("staff-order-menu-panel").evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  } finally { await page.close(); }
});

it("positions the standalone QR category row and anchors below the notch", async () => {
  const page = await mount("consumer", "light");
  try {
    await page.addStyleTag({ content: "#qr-category-0 { min-height: 1600px; }" });
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForFunction(() => scrollY === 500);
    expect((await page.getByTestId("qr-category-navigation").boundingBox())!.y).toBe(47);
    expect(await page.locator("#qr-category-0").evaluate(el => parseFloat(getComputedStyle(el).scrollMarginTop))).toBeGreaterThan(47);
  } finally { await page.close(); }
});

it.each([
  ["merchant", '[data-testid="merchant-guide-launcher"]'],
  ["closures", 'button:has-text("新增特殊營業日")'],
  ["products", 'button:has-text("攤位商品設定")'],
  ["catalog", ""], ["supply", ""], ["expense", ""], ["composer", ""],
])("keeps the %s dialog actions within the mobile safe area", async (screen, trigger) => {
  const page = await mount(screen, "light");
  try {
    if (trigger) await page.locator(trigger).click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    const topBar = dialog.locator("header, [data-testid=catalog-editor-header]").first();
    if (await topBar.count()) expect((await topBar.boundingBox())!.y).toBeGreaterThanOrEqual(insets.top);
    const first = dialog.getByRole("button").first();
    const rect = (await first.boundingBox())!;
    expect(rect.y).toBeGreaterThanOrEqual(insets.top);
    if (screen === "closures") {
      const footer = dialog.locator("footer button").last();
      expect(await footer.evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(810);
    }
    if (screen === "composer") {
      const expand = page.getByTestId("staff-product-list-toggle");
      if (await expand.getAttribute("aria-expanded") === "false") await expand.click();
      const add = page.getByTestId("staff-product-card").first().getByRole("button").last();
      await add.click(); // Set the draft quantity, then add the line to the cart.
      await page.getByTestId("staff-product-card").first().getByRole("button").last().click();
      const summary = page.getByTestId("staff-mobile-cart-summary");
      await summary.waitFor();
      expect(await summary.locator("span").first().evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(810);
      await page.getByTestId("staff-open-product-configurator").click();
      const sheet = page.getByTestId("staff-product-configurator");
      expect((await sheet.boundingBox())!.y).toBeGreaterThanOrEqual(47);
      expect(await sheet.locator("footer button").last().evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(810);
    }
  } finally { await page.close(); }
});

it.each([320, 390])("tracks inset changes on the empty cart at %ipx, including horizontal cutouts", async width => {
  const page = await mount("empty", "light", width);
  try {
    const session = await page.context().newCDPSession(page);
    const arrow = page.getByTestId("qr-back-to-top");
    for (const inset of [0, 34]) {
      await session.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: 0, bottom: inset, left: inset, right: inset } });
      const bounds = (await arrow.boundingBox())!;
      expect(844 - bounds.y - bounds.height).toBe(16 + inset);
      expect(width - bounds.x - bounds.width).toBe(16 + inset);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
  } finally { await page.close(); }
});

it("keeps the tablet merchant toolbar below the top inset", async () => {
  const page = await mount("merchant", "light", 768);
  try {
    await page.evaluate(() => { document.querySelector("#root")!.setAttribute("style", "min-height:200vh"); window.scrollTo(0, 400); });
    await page.waitForFunction(() => scrollY > 0);
    const header = page.getByTestId("merchant-workspace-header");
    expect(await header.evaluate(el => getComputedStyle(el).position)).toBe("sticky");
    expect((await header.boundingBox())!.y).toBe(47);
  } finally { await page.close(); }
});
