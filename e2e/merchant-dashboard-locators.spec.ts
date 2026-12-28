import { expect, test } from "@playwright/test";
import { merchantDashboardSummary } from "./local-navigation";

test("dashboard locators distinguish the visible overview from a hidden streamed copy", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.setContent(`
    <div hidden>
      <main>
        <section aria-label="營運摘要" data-testid="multi-stall-summary-dashboard">stale</section>
        <button>今天</button>
      </main>
    </div>
    <main>
      <section aria-label="營運摘要" data-testid="multi-stall-summary-dashboard">current</section>
      <button>今天</button>
    </main>
  `);

  await expect(page.getByTestId("multi-stall-summary-dashboard")).toHaveCount(2);
  const summary = merchantDashboardSummary(page);
  await expect(summary).toBeVisible();
  await expect(summary.and(page.getByRole("region", { name: "營運摘要", exact: true }))).toBeVisible();
  await expect(summary).toHaveText("current");
  await expect(summary).toHaveCount(1);
  const main = page.getByRole("main").filter({ has: summary });
  await expect(main.getByRole("button", { name: "今天", exact: true })).toBeVisible();

  // A genuinely visible duplicate must remain detectable, not silently pick one.
  await page.locator("div[hidden]").evaluate((element) => element.removeAttribute("hidden"));
  await expect(summary).toHaveCount(2);
});
