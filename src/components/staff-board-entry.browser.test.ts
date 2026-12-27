import path from "node:path";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { chromium, type Browser, type Page } from "@playwright/test";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import type { Scenario } from "@/test/staff-board-entry-browser-fixture";

const fixture = "@/test/staff-board-entry-browser-fixture";
const sources = process.env.STAFF_ENTRY_ORIGINALS;
const screens = process.env.STAFF_ENTRY_SCREENSHOTS;
const effectiveSource = (file: string) => {
  const original = sources && path.join(sources, path.relative(process.cwd(), file));
  return original && existsSync(original) ? original : file;
};
const seams: Record<string, string> = {
  "next/link": 'export default function Link(props) { return <a {...props} />; }',
  "next/navigation": 'export const useRouter=()=>({}); export const usePathname=()=>"/staff/demo";',
  "next/dynamic": "export default () => () => null;",
  "@/components/lazy-staff-order-board": 'export {StaffOrderBoard as LazyStaffOrderBoard} from "@/components/staff-order-board";',
  "@/lib/security": 'export const createRequestId=()=>"fixture";',
  "@/server/printing/print-timing-pilot": "export const pilotScopeUntil=()=>undefined;",
  "@/lib/server-clock": "export const getServerNowMs=Date.now;",
  "@/lib/performance-timing": "const measure=(_,fn)=>fn(); export const createPerformanceTiming=()=>({measure,measureDb:(fn)=>fn(),finish(){}});",
  "@/lib/authorization": `import {stall,role} from "${fixture}"; export const requirePagePermission=()=>({stall,role,roles:[role],principal:{user:{displayName:"測試人員"}}});`,
  "@/lib/prisma": `import {orders,paymentOptions} from "${fixture}"; export const prisma={order:{findMany:()=>orders}, paymentOption:{findMany:()=>paymentOptions},discountOption:{findMany:()=>[]}};`,
  "@/lib/staff-order-catalog": `import {configuration} from "${fixture}"; export const getStaffOrderPageConfiguration=()=>configuration;`,
  "@/lib/capacity": "export const getStaffCapacityData=()=>null;",
  "@/lib/workspace": `import {stall,role,modules} from "${fixture}"; export const getWorkspaceAccess=()=>[{id:stall.organizationId,roles:[role],stalls:[{...stall,roles:[role],isActive:true,kdsEnabled:modules.kds}]}];`,
  "@/lib/app-locale-server": "export const getRequestAppLocale=()=>({locale:window.scenario.locale});",
  // Exclude unrelated device services and subscriptions from the isolated board.
  "@/components/staff-order-board-live": "export const browserStaffOrderLiveEnvironment=()=>({}); export const startStaffOrderLiveLifecycle=()=>({stop(){}});",
  "@/components/staff-order-board-offline": "export const startStaffOrderOfflineIntake=()=>()=>{}; export const loadOfflineStaffOrders=async()=>[]; export const refreshStaffOrdersAfterOfflineSync=()=>{};",
  "@/components/staff-auto-print-agent": "export const StaffAutoPrintAgent=()=>null; export const notifyStaffPrintQueueChanged=()=>{}; export const notifyStaffCashPayment=()=>{}; export const beginDrawerCheckout=()=>null;",
  "@/components/pwa-controls": "export const PwaControls=()=>null;",
  "@/components/logout-button": "export const LogoutButton=()=>null;",
};
let browser: Browser;
let javascript: string;
let css: string;
let page: Page;
const errors: string[] = [];
const cashText = "尚未開班，現金收款前請先開班。";
const clockText = "尚未打卡，上班前請先打卡。";
beforeAll(async () => {
  const result = await build({
    entryPoints: ["src/test/staff-board-entry-browser-fixture.tsx"], bundle: true, write: false,
    format: "iife", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"', "process.env.VERCEL_GIT_COMMIT_SHA": "undefined" },
    plugins: [{ name: "isolated-staff-page", setup(builder) {
      builder.onResolve({ filter: /^(next\/|@\/)/ }, args => seams[args.path] ? { path: args.path, namespace: "fixture" } : undefined);
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ contents: seams[args.path], loader: "tsx", resolveDir: process.cwd() }));
      if (sources) builder.onLoad({ filter: /\.[tj]sx?$/ }, args => {
        const original = effectiveSource(args.path);
        if (original !== args.path) return { contents: readFileSync(original, "utf8"), loader: args.path.endsWith("tsx") ? "tsx" : "ts", resolveDir: path.dirname(args.path) };
      });
    }}],
  });
  javascript = result.outputFiles[0].text;
  const from = path.resolve("src/app/globals.css");
  css = (await postcss([tailwind()]).process(readFileSync(from, "utf8"), { from })).css;
  browser = await chromium.launch();
}, 60000);
afterEach(async () => { await page?.close(); expect(errors.splice(0)).toEqual([]); });
afterAll(async () => { await browser?.close(); });

async function mount(width: number, scenario: Scenario = {}) {
  await page?.close();
  page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 900 }, colorScheme: "light", serviceWorkers: "block" });
  page.on("pageerror", e => errors.push(e.message));
  await page.context().route("**/*", r => r.abort());
  await page.setContent('<html lang="zh-TW" data-theme="light"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root"></div></body></html>');
  await page.addStyleTag({ content: css });
  await page.evaluate(s => {
    window.scenario = s;
    // about:blank is opaque. Supply the browser facilities used on mount.
    for (const name of ["localStorage", "sessionStorage"]) Object.defineProperty(window, name, { value: { getItem: () => null, setItem() {} } });
    Object.defineProperty(document, "cookie", { get: () => "" });
    Object.defineProperty(navigator, "geolocation", { value: { watchPosition(callback: PositionCallback) {
      queueMicrotask(() => callback({ coords: { accuracy: 8, latitude: 0, longitude: 0 }, timestamp: Date.now() } as GeolocationPosition));
      return 1;
    }, clearWatch() {} } });
  }, scenario);
  await page.addScriptTag({ content: javascript });
  if (scenario.composer) await page.getByTestId("staff-product-card").waitFor();
  else if (scenario.locale) await page.getByRole("link").waitFor();
  else {
    await page.getByTestId("staff-sticky-header").waitFor();
    await page.waitForFunction(() => window.staffBoardCalls.some(call => call.path.endsWith("/cash-shifts")));
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  }
}
const dialog = () => page.getByRole("dialog");
const start = () => page.getByRole("button", { name: "開始開班", exact: true });
const finish = () => dialog().getByRole("button", { name: "確認收款", exact: true });
async function screenshot(name: string, width: number) {
  if (!screens) return;
  mkdirSync(screens, { recursive: true });
  await page.screenshot({ path: path.join(screens, `${sources ? "before" : "after"}-${name}-${width}.png`) });
}
async function checkout() {
  if (await page.getByTestId("staff-start-reminder-backdrop").isVisible()) await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "結帳收款", exact: true }).click();
  await finish().waitFor();
}
const patches = () => page.evaluate(() => window.staffBoardCalls.filter(c => c.method === "PATCH"));
it.each([320, 390, 768, 1440])("validates POS invoice input at %i px", async width => {
  await mount(width, { composer: true });
  page.setDefaultTimeout(3000);
  await page.getByTitle("增加 茶").click();
  await page.getByRole("button", { name: "加入購物車" }).click();
  if (width < 768) await page.getByTestId("staff-mobile-cart-summary").click();
  await page.getByTestId("staff-tablet-confirm-order").click();
  await page.getByRole("button", { name: "200", exact: true }).click();
  await page.getByRole("checkbox", { name: /電子發票/ }).check();
  const submit = page.getByRole("button", { name: "建立訂單並收款" });
  expect(await submit.isDisabled()).toBe(true);
  await page.getByLabel("載具號碼").fill("/ABC1234");
  expect(await submit.isEnabled()).toBe(true);
  await page.getByLabel("統編發票").check();
  expect(await submit.isDisabled()).toBe(true);
  await page.getByLabel("統一編號").fill("12345678");
  await page.getByLabel("公司抬頭").fill("測試公司");
  await submit.click();
  const body = await page.evaluate(() => window.staffBoardCalls.find(call => call.method === "POST")?.body);
  expect(body?.invoiceBuyer).toEqual({ buyerType: "BUSINESS", buyerTaxId: "12345678", buyerName: "測試公司" });
  expect(JSON.stringify(body)).not.toContain("/ABC1234");
  await page.getByText(/請確認網路連線及電子發票資料/).waitFor();
  expect(await page.getByLabel("統一編號").inputValue()).toBe("12345678");
}, 15000);

describe.each([390, 1440])("staff entry at %i px", { timeout: 30000 }, width => {
  it.each(["STAFF", "STALL_MANAGER"] as const)("loads without a dialog or input focus for %s", async role => {
    await mount(width, { role });
    if (role === "STAFF") await screenshot("board-load", width);
    expect(await dialog().count()).toBe(0);
    expect(await page.evaluate(() => document.activeElement instanceof HTMLInputElement)).toBe(false);
  });
  it("allows returning with an empty OTHER reason without sending a cancellation", async () => {
    await mount(width, { cash: "open" });
    page.setDefaultTimeout(3000);
    await page.getByRole("button", { name: "確認取消訂單" }).click();
    const modal = page.getByRole("alertdialog");
    await modal.getByRole("combobox").selectOption("OTHER");
    expect(await modal.getByRole("button", { name: "確認取消訂單" }).isDisabled()).toBe(true);
    await modal.getByRole("button", { name: "返回訂單" }).click();
    expect(await modal.count()).toBe(0);
    expect(await patches()).toHaveLength(0);
  });
  it("routes paid cash orders to cash refunds instead of direct cancellation", async () => {
    await mount(width, { cash: "open" });
    await page.locator("#completed-orders-heading").click({ timeout: 3000 });
    await page.getByText(/PAID-001/).click({ timeout: 3000 });
    expect(await page.getByTestId("completed-order-cancel").count()).toBe(0);
    expect(await page.getByRole("link", { name: "現金退款" }).getAttribute("href", { timeout: 3000 })).toBe("/staff/demo/cash");
    expect(await page.getByText(/請先處理退款/).isVisible()).toBe(true);
  });
  it("places the cash banner below the header with a 44px action", async () => {
    await mount(width);
    await screenshot("cash-banner", width);
    const banner = page.getByRole("status").filter({ hasText: cashText });
    expect(await banner.isVisible()).toBe(true);
    expect(await banner.evaluate(el => el.previousElementSibling?.tagName)).toBe("HEADER");
    expect((await start().boundingBox())?.height).toBeGreaterThanOrEqual(44);
  });
  it.each(["open", "unavailable", "offline"] as const)("hides cash guidance for %s", async cash => {
    await mount(width, { cash });
    expect(await page.getByRole("status").filter({ hasText: /尚未開班/ }).count()).toBe(0);
    expect(await start().count()).toBe(0);
    expect(await dialog().count()).toBe(0);
  });
  it("shows supervisor guidance without an open action to a viewer", async () => {
    await mount(width, { cash: "view" });
    expect(await page.getByText("尚未開班，請主管開班。").isVisible()).toBe(true);
    expect(await start().count()).toBe(0);
  });
  it("focuses the dialog and restores the trigger on Escape", async () => {
    await mount(width);
    if (await start().count()) await start().click();
    await dialog().waitFor();
    await screenshot("open-shift-dialog", width);
    expect(await dialog().evaluate(el => el === document.activeElement)).toBe(true);
    expect(await dialog().getByLabel("開班備用金（元）").getAttribute("aria-describedby")).toBe(await dialog().getByText("沒有備用金請填 0").getAttribute("id"));
    await page.keyboard.press("Escape");
    await dialog().waitFor({ state: "hidden" });
    expect(await start().evaluate(el => el === document.activeElement)).toBe(true);
  });
  it("opens one shift and enables cash on the same board", async () => {
    await mount(width);
    const enteredFromBanner = await start().isVisible();
    if (enteredFromBanner) await start().click();
    const submit = dialog().getByRole("button", { name: "開始現金班次" });
    expect(await submit.isDisabled()).toBe(true);
    await dialog().getByLabel(/^開班備用金/).fill("75");
    await submit.click();
    await dialog().waitFor({ state: "hidden" });
    await screenshot("after-open-shift", width);
    expect(await page.evaluate(() => window.staffBoardCalls.filter(c => c.method === "POST"))).toEqual([{ path: "/api/stalls/demo/cash-shifts", method: "POST", body: { operation: "OPEN", openingAmount: 75, note: null } }]);
    expect(await start().count()).toBe(0);
    await checkout();
    expect(await finish().isEnabled()).toBe(true);
    expect(enteredFromBanner).toBe(true);
  });
  it.each([true, false])("blocks cash before PATCH (payment module %s)", async payment => {
    await mount(width, { payment });
    await checkout();
    if (payment) await screenshot("checkout-cash-blocked", width);
    expect(await finish().isDisabled()).toBe(true);
    await finish().evaluate(el => (el as HTMLButtonElement).click());
    expect(await patches()).toEqual([]);
    expect(await dialog().getByText(cashText).isVisible()).toBe(true);
    expect(await dialog().getByRole("link", { name: "開始開班" }).getAttribute("href")).toBe("/staff/demo/cash");
  });
  it("accepts non-cash with one PATCH for a closed shift", async () => {
    await mount(width);
    await checkout();
    await dialog().getByRole("button", { name: "刷卡" }).click();
    await finish().click();
    await dialog().waitFor({ state: "hidden" });
    expect((await patches()).map(c => c.body?.paymentOptionId)).toEqual(["card"]);
  });
  it("recovers from a 409 by code when the shift is unknown", async () => {
    await mount(width, { cash: "offline", reject: true });
    await checkout();
    await finish().click();
    await dialog().getByText("some other text").waitFor();
    await screenshot("checkout-409-guidance", width);
    expect(await patches()).toHaveLength(1);
    expect(await dialog().getByText(cashText).isVisible()).toBe(true);
    expect(await dialog().getByRole("link", { name: "開始開班" }).getAttribute("href")).toBe("/staff/demo/cash");
  });
  it("retains ACTIVE_SHIFT_REQUIRED on combined table checkout", async () => {
    await mount(width, { cash: "unavailable", reject: true, table: true });
    await page.getByRole("button", { name: "同桌合併", exact: true }).click();
    await page.getByRole("button", { name: "合併結帳（2 筆）" }).click();
    await dialog().getByRole("button", { name: "完成訂單", exact: true }).click();
    await dialog().getByText("some other text").waitFor();
    expect((await patches()).map(call => call.path)).toEqual(["/api/stalls/demo/table-checkout"]);
    expect(await dialog().getByRole("link", { name: "開始開班" }).isVisible()).toBe(true);
    expect(await dialog().getByRole("link", { name: "開始開班" }).getAttribute("href")).toBe("/staff/demo/cash");
  });
  it("stacks attendance first and clocks in only after the explicit action", async () => {
    await mount(width, { role: "STAFF" });
    await screenshot("clockin-banner", width);
    const button = page.getByRole("button", { name: "打卡", exact: true });
    expect(await page.getByRole("status").allTextContents()).toEqual(expect.arrayContaining([expect.stringContaining(clockText), expect.stringContaining(cashText)]));
    expect((await button.boundingBox())!.y).toBeLessThan((await start().boundingBox())!.y);
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await button.click();
    expect(await dialog().evaluate(el => el === document.activeElement)).toBe(true);
    await dialog().getByRole("button", { name: "上班打卡" }).click();
    await dialog().waitFor({ state: "hidden" });
    expect(await button.count()).toBe(0);
    expect(await start().isVisible()).toBe(true);
    expect(await page.evaluate(() => window.staffBoardCalls.filter(c => c.method === "POST").map(c => c.body?.eventType))).toEqual(["CLOCK_IN"]);
  });
  it.each([["STALL_MANAGER", true, true], ["STAFF", true, false], ["STALL_MANAGER", false, false]] as const)("gates kitchen entry for %s with kds=%s", async (role, kds, visible) => {
    await mount(width, { role, kds, cash: "open" });
    const link = page.getByTestId("staff-function-grid").getByRole("link", { name: "廚房看板" });
    if (visible) await screenshot("toolbar-kds", width);
    expect(await link.isVisible()).toBe(visible);
    if (visible) {
      expect(await link.getAttribute("href")).toBe("/kitchen?stall=demo");
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  });
  it.each([["zh-TW", "返回首頁"], ["en", "Go to home"]] as const)("links the %s 404 to the public home page", async (locale, label) => {
    await mount(width, { locale });
    await screenshot(locale === "zh-TW" ? "not-found" : "not-found-en", width);
    expect(await page.getByRole("link").getAttribute("href")).toBe("/");
    expect(await page.getByRole("link").innerText()).toBe(label);
  });
});
