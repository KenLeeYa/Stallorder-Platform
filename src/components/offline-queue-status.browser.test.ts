import { build } from "esbuild";
import { chromium, type Browser } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let browser: Browser;
let javascript: string;
const seams: Record<string, string> = {
  "@/components/pwa-runtime": 'export const usePwaRuntime = () => ({ online: true, quality: "GOOD" });',
  "@/components/operations-locale": 'import { getOperationsMessage } from "@/lib/messages/operations"; export const useOperationsLocale = () => ({ t: (key, params) => getOperationsMessage("zh-TW", key, params) });',
  "@/offline/offline-operations": "export const getOfflineQueueSummary = async () => window.queueSummary;",
  "@/offline/sync-engine": "export const startOfflineSyncCoordinator = ({ onResult }) => { window.finishSync = onResult; return () => {}; }; export const synchronizeOfflineQueue = async () => ({ status: 'EMPTY', synchronized: 0, conflicts: 0 });",
};

beforeAll(async () => {
  const bundle = await build({
    stdin: {
      contents: 'import { createRoot } from "react-dom/client"; import { OfflineQueueStatus } from "@/components/offline-queue-status"; createRoot(document.getElementById("root")).render(<OfflineQueueStatus stallId="synthetic-stall" stallSlug="fixture" />);',
      loader: "tsx", resolveDir: process.cwd(),
    },
    bundle: true, write: false, format: "iife", jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [{ name: "offline-queue-ui-isolation", setup(builder) {
      builder.onResolve({ filter: /^@\// }, args => seams[args.path]
        ? { path: args.path, namespace: "fixture" } : undefined);
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({
        contents: seams[args.path], loader: "ts", resolveDir: process.cwd(),
      }));
    } }],
  });
  javascript = bundle.outputFiles[0].text;
  browser = await chromium.launch();
}, 60_000);
afterAll(async () => { await browser?.close(); });

describe("offline queue retry-limit warning", () => {
  it("remains visible after eligible work succeeds and disables retry when only exhausted work remains", async () => {
    const page = await browser.newPage({ serviceWorkers: "block" });
    try {
      // No API requests, authentication, real IndexedDB or external services.
      await page.context().route("**/*", route => route.abort());
      await page.setContent('<div id="root"></div>');
      await page.evaluate(() => {
        Object.assign(window, {
          queueSummary: {
            pendingCount: 2, retryExhaustedCount: 1, conflictCount: 0,
            permitExpiresAt: null, oldestPendingAt: null, storageClass: "PERSISTENT",
          },
        });
      });
      await page.addScriptTag({ content: javascript });
      const warning = page.getByText("OFFLINE_SYNC_RETRY_LIMIT", { exact: false });
      await warning.waitFor({ timeout: 5_000 });
      const retry = page.getByRole("button", { name: "立即同步" });
      expect(await retry.isEnabled()).toBe(true);
      await page.evaluate(() => {
        const fixture = window as unknown as {
          queueSummary: { pendingCount: number };
          finishSync: (result: object) => void;
        };
        fixture.queueSummary = { ...fixture.queueSummary, pendingCount: 1 };
        fixture.finishSync({ status: "SYNCED", synchronized: 1, conflicts: 0 });
      });
      await retry.waitFor();
      await page.waitForFunction(() => [...document.querySelectorAll("button")].some(button => button.disabled));
      expect(await warning.isVisible()).toBe(true);
      expect(await retry.isDisabled()).toBe(true);
    } finally {
      await page.close();
    }
  }, 20_000);
});
