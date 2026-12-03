import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Locator, type Page } from "@playwright/test";
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import type { SettingsBrowser } from "@/test/business-settings-browser-fixture";

const originals = process.env.BUSINESS_SETTINGS_ORIGINALS;
const screens = process.env.BUSINESS_SETTINGS_SCREENSHOTS;
const locales = ["zh-TW", "en"] as const;
const widths = [320, 390, 640, 768, 1024, 1440];
let browser: Browser, script: string, css: string, page: Page;
let nativeConfirms: string[];

beforeAll(async () => {
  const bundle = await build({
    entryPoints: ["src/test/business-settings-browser-fixture.tsx"],
    bundle: true, write: false, format: "iife", jsx: "automatic",
    define: { "process.env": "{}", "process.env.NODE_ENV": '"production"' },
    plugins: [{ name: "isolated-settings", setup(builder) {
      // The isolated document has no origin or session cookie.
      builder.onResolve({ filter: /^@\/lib\/csrf-client$/ }, () => ({ path: "csrf", namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({
        contents: 'export const csrfHeaders = () => ({"Content-Type":"application/json"});',
      }));
      if (originals) builder.onLoad({ filter: /(?:stall-business-hours-manager\.tsx|stall-modules-manager\.tsx|[\\/]messages[\\/]merchant\.ts)$/ }, args => ({
        contents: readFileSync(path.join(originals, path.relative(process.cwd(), args.path)), "utf8"),
        loader: args.path.endsWith(".tsx") ? "tsx" : "ts",
        resolveDir: path.dirname(args.path),
      }));
    } }],
  });
  script = bundle.outputFiles[0].text;
  const from = path.resolve("src/app/globals.css");
  const baselineClasses = originals ? `\n@source ${JSON.stringify(path.resolve(originals, "src/components").split(path.sep).join("/"))};` : "";
  const result = await postcss([tailwind()]).process(readFileSync(from, "utf8") + baselineClasses, { from });
  const font = readFileSync(require.resolve("next/dist/next-devtools/server/font/geist-latin.woff2")).toString("base64");
  css = result.css + `\n@font-face{font-family:Geist;src:url(data:font/woff2;base64,${font});font-weight:100 900}:root{--font-geist-sans:Geist}`;
  if (screens) await mkdir(screens, { recursive: true });
  browser = await chromium.launch();
}, 60_000);
afterEach(async () => { await page?.context().close(); });
afterAll(async () => { await browser?.close(); });

async function mount(screen: SettingsBrowser["screenName"], width: number, locale: string, acceptNative = false) {
  const height = width === 320 ? 640 : width === 390 ? 844 : 900;
  page = await browser.newPage({ viewport: { width, height }, colorScheme: "light", serviceWorkers: "block" });
  await page.context().route("**/*", route => route.abort());
  const errors: Error[] = [];
  page.on("pageerror", error => errors.push(error));
  nativeConfirms = [];
  page.on("dialog", async dialog => {
    if (dialog.type() === "confirm") nativeConfirms.push(dialog.message());
    if (acceptNative) await dialog.accept();
    else await dialog.dismiss();
  });
  await page.setContent(`<!doctype html><html lang="${locale}" data-theme="light"><meta name="viewport" content="width=device-width, initial-scale=1"><body><div id="root"></div></body></html>`);
  await page.addStyleTag({ content: css });
  await page.evaluate(value => { (window as unknown as SettingsBrowser).screenName = value; }, screen);
  await page.addScriptTag({ content: script });
  await page.locator(screen === "hours" ? "#business-hours-heading" : "#payment-options").waitFor({ timeout: 3000 }).catch(error => {
    throw errors[0] ?? error;
  });
  await page.evaluate(() => document.fonts.ready.then(() => true));
}

async function shot(name: string, width: number) {
  if (screens) await page.screenshot({ path: path.join(screens, `${originals ? "before" : "after"}-${name}-${width}.png`) });
}
const calls = () => page.evaluate(() => (window as unknown as SettingsBrowser).calls);
const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const deleteButton = () => page.getByTitle(/^(刪除|Delete) QA Card$/);
const dialog = () => page.getByRole("dialog").or(page.getByRole("alertdialog"));
const focused = (control: Locator) => control.evaluate(el => el === document.activeElement);

describe.each(locales)("hours in %s", locale => {
  it.each(widths)("fits the closed label on one line at %i", async width => {
    await mount("hours", width, locale);
    const labels = page.locator("label").filter({ has: page.getByRole("checkbox", { name: locale === "en" ? "Closed" : "公休", exact: true }) });
    const boxes = await labels.evaluateAll(elements => elements.map(label => {
      const text = document.createTreeWalker(label, NodeFilter.SHOW_TEXT).nextNode()!;
      const range = new Range();
      range.selectNodeContents(text);
      const rects = Array.from(range.getClientRects());
      const height = range.getBoundingClientRect().height;
      range.setEnd(text, 1);
      return { lines: new Set(rects.map(r => r.top)).size, height, glyphHeight: range.getBoundingClientRect().height,
        width: label.clientWidth, scroll: label.scrollWidth };
    }));
    if (locale === "en" && [320, 390, 1440].includes(width)) await shot("hours", width);
    const excess = await overflow();
    console.info("hours", locale, width, boxes[0], "page overflow", excess);
    expect(boxes).toHaveLength(7);
    expect(excess).toBe(0);
    for (const box of boxes) {
      expect(box.lines).toBe(1);
      expect(box.height).toBe(box.glyphHeight);
      expect(box.scroll).toBeLessThanOrEqual(box.width);
    }
  });
});

it.each([390, 1440])("sizes every hours control at %i", async width => {
  await mount("hours", width, "en");
  const sizes = await page.locator('[data-settings-scope="business-hours"]').locator('input[type="time"], label:has(> input[type="checkbox"]), button').evaluateAll(
    elements => elements.map(el => el.getBoundingClientRect().height),
  );
  await page.locator("fieldset").scrollIntoViewIfNeeded();
  await shot("hours-inputs", width);
  console.info("hours heights", width, sizes);
  expect(sizes).toHaveLength(29); // Seven rows of three time fields and a switch label, plus Save.
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(44);
});

it.each([390, 640, 1440])("sizes and separates all payment row controls at %i", async width => {
  await mount("payments", width, "zh-TW");
  const row = page.locator("#payment-options div.grid").filter({ has: deleteButton() }).last();
  const boxes = await row.locator("input,select,button").evaluateAll(els => els.map(el => {
    const { x, y, width, height, right, bottom } = el.getBoundingClientRect();
    return { x, y, width, height, right, bottom };
  }));
  await row.scrollIntoViewIfNeeded();
  if (width !== 640) await shot("payments-row", width);
  const excess = await overflow();
  console.info("payment boxes", width, boxes.map(b => [b.width, b.height]), "page overflow", excess);
  expect(boxes).toHaveLength(7);
  expect(excess).toBe(0);
  for (const box of boxes) expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  expect(Math.max(boxes[6].x - boxes[5].right, boxes[6].y - boxes[5].bottom)).toBeGreaterThanOrEqual(8);
});

describe.each(locales)("payment confirmation in %s", locale => {
  it.each([320, 390, 1440])("opens an accessible modal with safe focus at %i", async width => {
    await mount("payments", width, locale);
    await deleteButton().click();
    // Headless Chromium excludes browser chrome. For a native prompt this captures the page after dismissal.
    if (locale === "zh-TW") await shot("payments-delete-dialog-open", width);
    const title = locale === "en" ? "Delete payment method" : "刪除付款方式";
    const body = locale === "en" ? "Are you sure you want to delete QA Card? Historical payments will still retain their names." : "確定刪除 QA Card？歷史付款仍會保留名稱。";
    expect(await calls()).toEqual([]);
    expect(nativeConfirms).toEqual([]);
    await page.getByRole("heading", { name: title }).waitFor();
    await dialog().getByText(body, { exact: true }).waitFor();
    expect(await dialog().getAttribute("aria-label") ?? await dialog().getAttribute("aria-labelledby")).toBeTruthy();
    expect(await dialog().evaluate(el => el.matches(":modal") || el.getAttribute("aria-modal") === "true")).toBe(true);
    expect(await focused(dialog().getByRole("button", { name: locale === "en" ? "Cancel" : "取消", exact: true }))).toBe(true);
    for (const key of ["Tab", "Tab", "Tab", "Shift+Tab", "Shift+Tab", "Shift+Tab"]) {
      await page.keyboard.press(key);
      expect(await dialog().evaluate(el => el.contains(document.activeElement))).toBe(true);
    }
    expect(await overflow()).toBe(0);
    const bounds = (await dialog().boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
  });
});

describe.each([390, 1440])("payment edits at %i", width => {
  it.each(["取消", "Escape", "backdrop"])("dismisses with %s, retains drafts and returns focus without a request", async action => {
    await mount("payments", width, "zh-TW");
    const code = page.locator('[data-field-key="payment-card:code"]');
    await code.fill("DRAFT");
    await deleteButton().click();
    if (!nativeConfirms.length) {
      if (action === "取消") await dialog().getByRole("button", { name: action, exact: true }).click();
      else if (action === "Escape") await page.keyboard.press("Escape");
      else await page.mouse.click(2, 2);
    }
    await dialog().waitFor({ state: "hidden" });
    if (action === "取消") await shot("payments-after-cancel", width);
    expect(await code.inputValue()).toBe("DRAFT");
    expect(await calls()).toEqual([]);
    expect(await focused(deleteButton())).toBe(true);
    expect(nativeConfirms).toEqual([]);
  });

  it("sends exactly one unchanged PATCH only upon confirmation", async () => {
    await mount("payments", width, "zh-TW", true);
    expect(await calls()).toEqual([]);
    await deleteButton().click();
    if (!nativeConfirms.length) {
      expect(await calls()).toEqual([]);
      await dialog().getByRole("button", { name: "刪除", exact: true }).click();
    }
    await page.getByText("付款方式已刪除。", { exact: true }).waitFor();
    expect(await calls()).toEqual([{ url: "/api/merchant/stalls/qa/modules", method: "PATCH",
      body: { operation: "DELETE_PAYMENT_OPTION", paymentOptionId: "card" } }]);
    expect(await deleteButton().count()).toBe(0);
    await dialog().getByRole("button").last().click();
    await page.getByTitle("刪除 Cash").scrollIntoViewIfNeeded();
    await shot("payments-after-confirm", width);
    expect(nativeConfirms).toEqual([]);
  });
});
