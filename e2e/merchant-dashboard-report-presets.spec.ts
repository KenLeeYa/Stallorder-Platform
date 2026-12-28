import { expect, test } from "@playwright/test";
import { gotoLocalPath, loginLocalTestAccount, merchantDashboardSummary } from "./local-navigation";

const organizationId = "11111111-1111-4111-8111-111111111111";
const stallId = "22222222-2222-4222-8222-222222222222";

test.use({ timezoneId: "UTC", serviceWorkers: "block" });

test.beforeEach(async ({ page, baseURL }) => {
  expect(["localhost", "127.0.0.1"]).toContain(new URL(baseURL!).hostname);
  await loginLocalTestAccount(page, "owner@stallorder.test", "StallOrderDemo!2026");
});

for (const width of [320, 390]) {
  test(`營運總覽 ${width}px 自動更新台北時間，保留精簡標頭`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.clock.install();
    await gotoLocalPath(page, `/merchant/dashboard?organizationId=${organizationId}`);
    // Streaming/navigation can temporarily retain a hidden copy of the server-rendered dashboard.
    // Scope to the visible summary, but still require exactly one to catch genuine UI duplicates.
    const summary = merchantDashboardSummary(page);
    await expect(summary).toHaveCount(1);
    await expect(summary.and(page.getByRole("region", { name: "營運摘要", exact: true }))).toBeVisible();
    await expect(page).toHaveURL(/dashboardPreset=/);

    const main = page.getByRole("main").filter({ has: summary });
    const today = main.getByRole("button", { name: "今天", exact: true });
    const refresh = main.getByRole("button", { name: /重新整理|手動更新/ });
    for (const button of await refresh.all()) {
      if (await button.isVisible()) {
        expect.soft((await button.boundingBox())!.width).toBeLessThanOrEqual(48);
      }
    }

    // Preserve the real response shape and control only the server's success time.
    const endpoint = "**/api/merchant/dashboard/overview?*";
    let generatedAt = "2026-12-23T15:59:00Z";
    await page.route(endpoint, async (route) => {
      const response = await route.fetch();
      expect(response.ok()).toBeTruthy();
      await route.fulfill({ response, json: { ...await response.json(), generatedAt } });
    });
    for (const [instant, time] of [
      ["2026-12-23T15:59:00Z", "23:59"],
      ["2026-12-23T16:01:00Z", "00:01"],
    ]) {
      generatedAt = instant;
      const poll = page.waitForResponse(endpoint, { timeout: 10_000 });
      await page.clock.fastForward(45_000);
      expect((await poll).ok()).toBeTruthy();
      const stamp = main.getByText(time).first();
      await expect(stamp).toBeVisible();
      await expect(stamp.locator("..")).toContainText(/最後更新|更新時間/);
      const box = (await stamp.boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual((await today.boundingBox())!.y);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
  });
}

// UTC Wednesday evening is Thursday 00:05 in Asia/Taipei.
const presets = [
  ["今天", "2026-12-24", "2026-12-24"],
  ["昨天", "2026-12-23", "2026-12-23"],
  ["本週", "2026-12-21", "2026-12-24"],
  ["本月", "2026-12-01", "2026-12-24"],
] as const;

for (const [index, path] of [
  "/merchant/reports/overview", "/merchant/reports/stalls", "/merchant/reports/products",
  "/merchant/reports/payments", "/merchant/reports/orders", "/merchant/reports/cash-shifts",
  "/merchant/operating-profit",
].entries()) {
  const width = [320, 390, 768, 1440][index % 4];
  test(`${path} ${width}px 快捷日期單擊即套用台北日期並保留攤位`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.clock.setFixedTime(new Date("2026-12-23T16:05:00Z"));
    const query = new URLSearchParams({ organizationId, stallId, dateFrom: "2026-12-02", dateTo: "2026-12-04" });
    await gotoLocalPath(page, `${path}?${query}`);
    const row = page.getByTestId("report-date-action-row").filter({ visible: true });
    for (const [name, from, to] of presets) {
      await test.step(name, async () => {
        const button = row.getByRole("button", { name, exact: true });
        const matches = (url: URL) => url.pathname === path
          && url.searchParams.get("organizationId") === organizationId
          && url.searchParams.getAll("stallId").join(",") === stallId
          && url.searchParams.get("dateFrom") === from
          && url.searchParams.get("dateTo") === to;
        const [result] = await Promise.all([
          page.waitForResponse((response) => response.request().method() === "GET"
            && matches(new URL(response.url())), { timeout: 10_000 }),
          button.click(),
        ]);
        expect(result.ok()).toBeTruthy();
        await expect(page).toHaveURL(matches);
        await expect(button).toHaveAttribute("aria-pressed", "true");
      });
    }
    const applied = page.url();
    await row.getByRole("button", { name: "自訂", exact: true }).click();
    await expect(page.locator('input[type="date"]:visible[name="dateFrom"]')).toBeVisible();
    await expect(page).toHaveURL(applied);
  });
}
