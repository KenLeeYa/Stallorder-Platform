import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleProvider } from "@/components/locale-provider";
import { ReportFilters, ReportNavigation } from "@/components/report-navigation";

function source(relativePath: string) {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}

const reportNavigation = source("./report-navigation.tsx");
const reportExportButton = source("./report-export-button.tsx");
const reportMessages = source("../lib/messages/reports.ts");
const merchantMessages = source("../lib/messages/merchant.ts");
const merchantHeader = source("./merchant-workspace-header.tsx");
const operatingProfitPage = source("../app/merchant/operating-profit/page.tsx");
const operatingProfitDashboard = source("./operating-profit-dashboard.tsx");
const reportPages = [
  "overview",
  "orders",
  "stalls",
  "products",
  "payments",
  "cash-shifts",
].map((page) => source(`../app/merchant/reports/${page}/page.tsx`));

describe("merchant report behavior contract", () => {
  it("renames the merchant entry and report eyebrow to stall reports", () => {
    expect(merchantHeader).toContain('m("攤位報表")');
    expect(merchantHeader).not.toContain('m("跨攤位報表")');
    expect(merchantMessages).toContain('"攤位報表":');
    expect(reportMessages).toContain('"reports.eyebrow": ["攤位報表"');
  });

  it("shows stall scope only for multi-stall organizations on every report page", () => {
    expect(reportNavigation).toContain("multiStallMode: boolean");
    expect(reportNavigation).toContain("{multiStallMode ? <fieldset");
    for (const page of reportPages) {
      expect(page).toContain('multiStallMode={scope.workspace.operatingMode === "MULTI_STALL"}');
    }

    const props = {
      organizationId: "organization-1",
      stalls: [{ id: "stall-1", name: "測試攤位" }],
      selectedStallIds: ["stall-1"],
      dateFrom: "2026-08-30",
      dateTo: "2026-08-30",
    };
    const render = (multiStallMode: boolean) => renderToStaticMarkup(
      <LocaleProvider initialLocale="zh-TW" hasLocaleCookie>
        <ReportFilters {...props} multiStallMode={multiStallMode} />
      </LocaleProvider>,
    );
    expect(render(false)).not.toContain("<fieldset");
    expect(render(true)).toContain("<fieldset");
  });

  it("preserves a restricted stall selection when the stall picker is hidden", () => {
    const render = (selectedStallIds: string[], multiStallMode: boolean) => renderToStaticMarkup(
      <LocaleProvider initialLocale="zh-TW" hasLocaleCookie>
        <ReportFilters organizationId="organization-1"
          stalls={[{ id: "stall-1", name: "First" }, { id: "stall-2", name: "Second" }]}
          selectedStallIds={selectedStallIds} dateFrom="2026-08-30" dateTo="2026-08-30"
          multiStallMode={multiStallMode} />
      </LocaleProvider>,
    );
    const hiddenStall = /<input(?=[^>]*type="hidden")(?=[^>]*name="stallId")(?=[^>]*value="stall-1")[^>]*>/;
    expect(render(["stall-1"], false)).toMatch(hiddenStall);
    expect(render(["stall-1", "stall-2"], false)).not.toMatch(hiddenStall);
    expect(render(["stall-1"], true)).not.toMatch(hiddenStall);
  });

  it("reuses the stall report day, week, and month query controls for operating profit", () => {
    expect(reportNavigation).toContain('applyPreset(nextPreset: Exclude<DatePreset, "CUSTOM">)');
    expect(reportNavigation).toContain('["TODAY", "YESTERDAY", "WEEK", "MONTH", "CUSTOM"]');
    expect(operatingProfitPage).toContain('multiStallMode={workspace.operatingMode === "MULTI_STALL"}');
    expect(operatingProfitDashboard).toContain("<ReportFilters");
    expect(operatingProfitDashboard).toContain("showExport={false}");
  });

  it("places apply and export immediately after custom with compact phone labels", () => {
    const customIndex = reportNavigation.indexOf('value === "CUSTOM"');
    const actionsIndex = reportNavigation.indexOf('data-testid="report-filter-actions"');
    expect(reportNavigation).toContain('data-testid="report-date-action-row"');
    expect(reportNavigation).toContain('data-testid="report-date-action-scroll"');
    expect(reportNavigation).toContain("grid min-w-0");
    expect(reportNavigation).toContain("w-full min-w-0 max-w-full overflow-x-auto");
    expect(reportNavigation).toContain("min-w-0 max-w-full overflow-x-hidden");
    expect(actionsIndex).toBeGreaterThan(customIndex);
    expect(reportNavigation).toContain("ml-auto flex shrink-0");
    expect(reportNavigation).toContain("sr-only sm:not-sr-only");
    expect(reportExportButton).toContain("sr-only sm:not-sr-only");
    expect(reportExportButton).toContain('aria-label={t("reports.export.action")}');
  });

  it("keeps long operating-profit data panels collapsible", () => {
    for (const testId of [
      "operating-profit-pnl",
      "operating-profit-cash-flow",
      "operating-profit-expense-categories",
      "operating-profit-daily-sales",
      "operating-profit-product-margins",
    ]) {
      expect(operatingProfitDashboard).toContain(`testId="${testId}"`);
    }
    expect(operatingProfitDashboard).toContain("<CollapsiblePanel");
  });
});

it("carries the applied scope across all report tabs without carrying the old page", () => {
  const html = renderToStaticMarkup(
    <LocaleProvider initialLocale="zh-TW" hasLocaleCookie>
      <ReportNavigation organizationId="org" active="orders" dateFrom="2026-12-01" dateTo="2026-12-20" selectedStallIds={["a", "b"]} />
    </LocaleProvider>,
  );
  const urls = [...html.matchAll(/href="([^"]+)"/g)].map(match => new URL(match[1].replaceAll("&amp;", "&"), "https://example.test"));
  expect(urls).toHaveLength(6);
  for (const { searchParams } of urls) {
    expect(searchParams.getAll("stallId")).toEqual(["a", "b"]);
    expect(searchParams.get("dateFrom")).toBe("2026-12-01");
    expect(searchParams.get("dateTo")).toBe("2026-12-20");
    expect(searchParams.has("page")).toBe(false);
  }
  expect(reportNavigation).toContain("stallIds={selectedStallIds} dateFrom={dateFrom} dateTo={dateTo}");
});
