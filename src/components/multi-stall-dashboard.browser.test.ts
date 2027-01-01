import { build } from "esbuild";
import { chromium } from "@playwright/test";
import { expect, it } from "vitest";

it("keeps the latest dashboard and marks retained alerts stale until retry succeeds", async () => {
  const bundle = await build({
    stdin: { loader: "tsx", resolveDir: process.cwd(), contents: `
      import {createRoot} from "react-dom/client";
      import {MessageTestProvider} from "./src/test/message-test-provider";
      import {MultiStallDashboard} from "./src/components/multi-stall-dashboard";
      window.requests = [];
      window.fetch = () => new Promise(resolve => window.requests.push((message, status) =>
        resolve(new Response(JSON.stringify({
          generatedAt: new Date().toISOString(), summary: {totalSales: 10, cancellationRate: 0},
          stalls: [], alerts: [{id:"1", stallName:"QA", status:"ACTIVE", message}],
        }), {status}))));
      createRoot(document.getElementById("root")).render(
        <MessageTestProvider initialLocale="en">
          <MultiStallDashboard organizationId="org" organizationName="QA" currency="TWD"
            stalls={[{id:"a",name:"A",isActive:true}]} canManageOrdering singleStallMode
            initialPreset="CUSTOM" initialDateRange={{dateFrom:"2026-01-01", dateTo:"2026-01-31"}} />
        </MessageTestProvider>);
    ` },
    bundle: true, write: false, jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' },
    plugins: [{ name: "local-dashboard", setup(builder) {
      builder.onResolve({ filter: /^(next\/link|server-only|@\/lib\/supabase-browser)$/ },
        args => ({ path: args.path, namespace: "qa" }));
      builder.onLoad({ filter: /.*/, namespace: "qa" }, () => ({
        contents: 'export default "a"; export const createOptionalSupabaseBrowserClient = () => null;',
      }));
    } }],
  });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(4000);
    await page.route("**/*", route => route.fulfill({ contentType: "text/html", body: '<div id="root"></div>' }));
    await page.goto("http://localhost/");
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    type Fixture = Window & typeof globalThis & { requests: Array<(message: string, status: number) => void> };
    const pending = (index: number) => page.waitForFunction(i => (window as Fixture).requests.length > i, index);
    const reply = (index: number, message: string, status = 200) =>
      page.evaluate(({ i, text, code }) => (window as Fixture).requests[i](text, code), { i: index, text: message, code: status });
    await pending(0);
    await page.locator('input[type="date"]').first().fill("2026-01-02");
    await pending(1);
    await reply(1, "Current");
    await page.getByText("Current", { exact: true }).waitFor();
    await reply(0, "Obsolete");
    const refresh = page.locator("button[title]").first();
    await refresh.click();
    await pending(2);
    await reply(2, "Failure", 500);
    const warning = page.getByRole("alert");
    await warning.waitFor();
    expect(await warning.textContent()).toContain("outdated");
    expect(await page.getByText("Current", { exact: true }).isVisible()).toBe(true);
    expect(await page.locator("article button").isDisabled()).toBe(true);
    await refresh.click();
    await pending(3);
    expect(await warning.isVisible()).toBe(true);
    await reply(3, "Recovered");
    await page.getByText("Recovered", { exact: true }).waitFor();
    expect(await warning.count()).toBe(0);
  } finally {
    await browser.close();
  }
}, 30_000);
