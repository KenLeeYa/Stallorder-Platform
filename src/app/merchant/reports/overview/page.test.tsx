import { PassThrough } from "node:stream";
import { renderToPipeableStream } from "react-dom/server";
import { expect, it, vi } from "vitest";
import ReportOverviewPage from "./page";

const hours = vi.hoisted(() => vi.fn());
vi.mock("@/lib/report-data", () => ({getHourlySalesReport: hours, getCancellationReasonReport: async () => []}));
vi.mock("@/lib/app-locale-server", () => ({getRequestAppLocale: async () => ({locale:"zh-TW"})}));
vi.mock("@/lib/report-scope", () => ({requireReportScope: async () => ({
  workspace:{id:"org",defaultCurrency:"TWD",businessName:"QA"}, stalls:[{id:"stall"}], availableStalls:[],
  dateFrom:"2026-12-16",dateTo:"2026-12-16"
})}));
vi.mock("@/server/billing/feature-access", () => ({getFeatureAccess: async () => ({allowed:true})}));
vi.mock("@/lib/security", () => ({createRequestId: () => "test"}));
vi.mock("@/lib/performance-timing", () => ({createPerformanceTiming: () => ({
  measure: (_field:string, run:()=>unknown) => run(), measureDb: (run:()=>unknown) => run(), finish:vi.fn()
})}));
vi.mock("@/components/report-navigation", () => ({ReportFilters:()=>null,ReportNavigation:()=>null}));
vi.mock("@/components/feature-upgrade-notice", () => ({FeatureUpgradeNotice:()=>null}));
vi.mock("@/components/route-loading-skeleton", () => ({RouteLoadingSkeleton:()=>null}));
vi.mock("@/lib/prisma", () => ({prisma:{dailyStallSummary:{findMany:async()=>[]}}}));

it("streams permitted totals before slow hourly data and then fills all 24 hours", async () => {
  let release!: () => void;
  hours.mockReturnValue(new Promise(resolve => {release=()=>resolve([]);}));
  const tree = await ReportOverviewPage({searchParams: Promise.resolve({})});
  const out = new PassThrough();
  let html = "";
  out.on("data", chunk => {html += chunk.toString();});
  const stream = renderToPipeableStream(tree, {onShellReady:()=>stream.pipe(out)});
  try {
    await vi.waitFor(()=>expect(html).toContain("sales-summary-dashboard"));
    expect(html).not.toContain("hourly-sales-dashboard");
    release();
    await vi.waitFor(()=>expect(html.match(/hourly-sales-cell/g)).toHaveLength(24));
  } finally {release();stream.abort();}
});
