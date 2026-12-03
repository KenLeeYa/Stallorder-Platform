import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "@playwright/test";
import { build, type Plugin } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const originals = process.env.ADMIN_WORDING_ORIGINALS;
const screenshots = process.env.ADMIN_WORDING_SCREENSHOTS;
const instant = "2026-12-02T17:05:00.000Z";
const rows = ["PENDING_REVIEW", "APPROVED"].map((status, i) => ({
  id: `00000000-0000-4000-8000-00000000000${i + 1}`, applicationNumber: `QA-00${i + 1}`,
  merchantName: `測試商家 ${i + 1}`, businessType: "FOOD_TRUCK", city: null, status,
  submittedAt: instant, riskLevel: "LOW", riskReasonCodes: [], assignedReviewer: null,
}));
const fixture = {
  rows, pagination: { page: 1, pageSize: 5, total: 2, totalPages: 1, firstItem: 1, lastItem: 2 },
  scope: { version: "v1", environment: "local", principalKey: "1".repeat(64), sessionEpoch: "2".repeat(64), permissionRevision: "3".repeat(64), context: { kind: "platform" } },
  detail: { ...rows[0], applicant: { providerDisplayKinds: [], merchantApplications: [{ ...rows[0], createdAt: instant }] },
    riskReasonsJson: [], expectedStartDate: "2026-12-09", reviewedAt: instant, estimatedDailyOrders: null },
  invoice: { readiness: "ARCHITECTURE_READY", productionIssueEnabled: false, providers: [{
    provider: "ECPAY", label: "綠界 ECPay", contractStatus: "OFFICIAL_DOCS_LOCATED", liveBlocker: "ECPAY_EINVOICE_CONTRACT_NOT_VERIFIED",
  }], connections: [], documents: [], operations: [], openReconciliationCases: 0 },
};

const seams: Record<string, string> = {
  "next/font/google": "export const Geist=()=>({variable:'sans'});export const Geist_Mono=()=>({variable:'mono'});",
  "next/script": "export default ()=>null;",
  "@/components/pwa-runtime": "export const PwaRuntime=({children})=>children;",
  "@/components/client-exception-reporter": "export const ClientExceptionReporter=()=>null;",
  "@/components/navigation-state-manager": "export const NavigationStateManager=()=>null;",
  "@/components/vercel-performance-monitoring": "export const VercelPerformanceMonitoring=()=>null;",
  "next/headers": `export const headers=async()=>new Headers({"accept-language":"en-US","x-stallorder-admin-return-path":window.fixturePath==="/admin/health"?"/admin/health":"/admin/billing"});
    export const cookies=async()=>({get:()=>window.preference ? {value:window.preference} : undefined});`,
  "next/navigation": 'export const usePathname=()=>window.fixturePath; export const useRouter=()=>({}); export const notFound=()=>{throw Error("missing fixture")};',
  "next/link": "export default function Link({href,children,...props}) {return <a href={href} {...props}>{children}</a>}",
  "server-only": "",
  "@/server/resilience/health-service": 'export const getDependencyHealthSnapshot=async()=>({status:"HEALTHY",checkedAt:window.sample.rows[0].submittedAt,dependencies:[]});',
  "@/server/billing/payg-close-dashboard": "export const getPaygCloseDashboard=async()=>({latestRunAt:window.sample.rows[0].submittedAt,eligible:0,succeeded:0,skipped:0,failed:0,retryCount:0,unclosedPeriods:0});",
  "@/lib/admin-billing-data": `export const getAdminBillingOverview=async()=>({metrics:{activeSubscriptions:2,trialingSubscriptions:1,pastDueSubscriptions:0,suspendedSubscriptions:0,openInvoices:0,overdueInvoices:0,paidInvoices:0,monthlyInvoiced:0,monthlyCollected:0,trialConversions:0},pendingRequests:[],pendingPayments:[]});
    export const getAdminPlanCatalog=async()=>({versions:[],addOns:[],featureFlags:[]});
    export const getAdminSubscription=async()=>({id:"qa",status:"ACTIVE",plan:{code:"STANDARD"},planVersion:{displayName:"QA",version:1},
      billingPeriodStart:new Date(window.sample.rows[0].submittedAt),billingPeriodEnd:new Date("2027-01-02T16:00:00Z"),
      organization:{businessName:"QA",billingStallUsageSummaries:[],auditLogs:[]},billingChangeRequests:[],items:[],invoices:[]});
    export const getAdminInvoice=async()=>({id:"qa",invoiceNumber:"QA-INV",organization:{businessName:"QA"},subscription:{planVersion:{displayName:"QA"}},
      status:"PAID",dueAt:new Date(window.sample.rows[0].submittedAt),currency:"TWD",lineItems:[],manualPayments:[],subtotal:10,discountAmount:0,totalAmount:10,amountPaid:10,amountDue:0});`,
  "@/lib/authorization": 'export const requirePlatformAdminPage=async()=>({user:{displayName:"QA"}});',
  "@/server/admin/admin-module-visibility": "export const getAdminModuleVisibility=async()=>({delivery:false,payments:true});",
  "@/server/operations-read-scope": "export const createOperationsScope=()=>window.sample.scope;",
  "@/server/merchant-applications/merchant-application-admin-service": `export const listPaginatedMerchantApplications=async()=>({rows:window.sample.rows,pagination:window.sample.pagination});
    export const getMerchantApplicationForAdmin=async()=>window.sample.detail;export const listPlatformReviewers=async()=>[];`,
  "@/server/e-invoice/e-invoice-service": "export const getAdminEInvoiceData=async()=>window.sample.invoice;",
};
const fixturePlugin: Plugin = { name: "admin-presentation-fixtures", setup(builder) {
  builder.onResolve({filter: /.*/}, args => Object.hasOwn(seams, args.path) ? {path: args.path, namespace: "fixtures"} : undefined);
  builder.onLoad({filter: /.*/, namespace: "fixtures"}, args => ({contents: seams[args.path], loader: "tsx", resolveDir: root}));
  if (originals) builder.onLoad({filter: /[\\/]src[\\/].*\.tsx?$/}, args => {
    const original = path.join(originals, path.relative(root, args.path));
    return existsSync(original) ? {contents: readFileSync(original, "utf8"), loader: args.path.endsWith(".tsx") ? "tsx" : "ts", resolveDir: path.dirname(args.path)} : undefined;
  });
}};

let browser: Browser;
let javascript: string;
let css: string;
beforeAll(async () => {
  const cssFile = path.join(root, "src/app/globals.css");
  css = (await postcss([tailwind({base: root})]).process(readFileSync(cssFile, "utf8"), {from: cssFile})).css;
  const fontDirectory = path.dirname(require.resolve("next/package.json"));
  for (const [family, file, variable] of [["Geist", "geist-latin", "sans"], ["Geist Mono", "geist-mono-latin", "mono"]]) {
    const font = readFileSync(path.join(fontDirectory, "dist/next-devtools/server/font", file + ".woff2")).toString("base64");
    css += `@font-face{font-family:"${family}";src:url(data:font/woff2;base64,${font});font-weight:100 900}.${variable}{--font-geist-${variable}:"${family}",${variable === "mono" ? "monospace" : "sans-serif"}}`;
  }
  const output = await build({bundle: true, write: false, format: "iife", jsx: "automatic", plugins: [fixturePlugin],
    loader: {".css":"empty"}, define: {"process.env.VERCEL": '"0"', "process.env.NODE_ENV": '"production"'}, stdin: {resolveDir: root, loader: "tsx", contents: `
      import {createRoot} from "react-dom/client";
      import AdminLayout from "./src/app/admin/layout";
      import List from "./src/app/admin/merchant-applications/page";
      import Detail from "./src/app/admin/merchant-applications/[applicationId]/page";
      import Invoice from "./src/app/admin/e-invoice/page";
      import Health from "./src/app/admin/health/page";
      import BillingOverview from "./src/app/admin/billing/page";
      import Subscription from "./src/app/admin/subscriptions/[subscriptionId]/page";
      import BillingInvoice from "./src/app/admin/invoices/[invoiceId]/page";
      import RootLayout from "./src/app/layout";
      window.fetch=async()=>Response.json({version:"v1",scope:window.sample.scope,rows:window.sample.rows,pagination:window.sample.pagination});
      async function render() {
        const content=window.screenName==="detail" ? await Detail({params:Promise.resolve({applicationId:window.sample.rows[0].id})})
          : window.screenName==="billing-overview" ? await BillingOverview()
          : window.screenName==="health" ? await Health()
          : window.screenName==="subscription" ? await Subscription({params:Promise.resolve({subscriptionId:"qa"})})
          : window.screenName==="billing" ? await BillingInvoice({params:Promise.resolve({invoiceId:"qa"})})
          : window.screenName==="invoice" ? await Invoice() : await List({searchParams:Promise.resolve({})});
        const layout=await AdminLayout({children:content});
        createRoot(document).render(await RootLayout({children: layout}));
      }
      render().catch(error=>document.getElementById("root").textContent=error.message);`},
  });
  javascript = output.outputFiles[0].text;
  browser = await chromium.launch();
}, 60000);
afterAll(async () => { await browser?.close(); });

const cases = ["applications-list", "action-buttons", "status-badges", "dates", "application-detail", "e-invoice", "shell-default", "shell-english", "e-invoice-english", "health", "subscription-detail", "invoice-detail", "unknown-code", "billing-overview"] as const;
describe.each([{width:390,height:844},{width:1440,height:900}])("admin wording at $width px", viewport => {
  it.each(cases)("%s", async testCase => {
    const page = await browser.newPage({viewport, locale:"en-US", timezoneId:"America/Los_Angeles", colorScheme:"light"});
    try {
      await page.context().route("**/*", route => route.abort());
      await page.setContent('<html data-theme="light"><body class="bg-stone-50"><div id="root"></div></body></html>');
      const screenName = testCase === "application-detail" ? "detail" : testCase.startsWith("e-invoice") || testCase === "unknown-code" ? "invoice"
        : testCase === "billing-overview" ? "billing-overview" : testCase === "health" ? "health" : testCase === "subscription-detail" ? "subscription" : testCase === "invoice-detail" ? "billing" : "list";
      const fixturePath = {
        list: "/admin/merchant-applications", detail: "/admin/merchant-applications/" + rows[0].id,
        invoice: "/admin/e-invoice", health: "/admin/health", subscription: "/admin/subscriptions/qa",
        billing: "/admin/invoices/qa", "billing-overview": "/admin/billing",
      }[screenName];
      const preference = testCase === "shell-default" || testCase === "billing-overview" ? null : (testCase.endsWith("english") || testCase === "health") ? "en" : "zh-TW";
      await page.evaluate(args => { Object.assign(window, args); }, {sample: testCase === "unknown-code"
        ? {...fixture, invoice:{...fixture.invoice, readiness:"FUTURE_STAGE"}} : fixture, screenName, fixturePath, preference});
      await page.evaluate(() => {
        // An isolated about:blank page has no cookie jar. Model document.cookie in memory.
        let cookie = "";
        Object.defineProperty(document, "cookie", {get: () => cookie, set: value => { cookie = String(value); }});
      });
      await page.addScriptTag({content:javascript});
      await page.locator("main h1").waitFor({timeout:5000});
      await page.addStyleTag({content:css});
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const activeHref = await page.locator('nav [aria-current="page"]').getAttribute("href");
      expect(activeHref).toBe(fixturePath.split("/").slice(0, 3).join("/"));
      const record = page.locator('[data-row-id]:visible').first();
      const region = testCase === "action-buttons" || testCase === "status-badges"
        ? page.getByTestId(viewport.width < 1024 ? "merchant-applications-mobile-list" : "merchant-applications-desktop-table")
        : testCase === "dates" ? record : null;
      if (screenshots) {
        mkdirSync(screenshots, {recursive:true});
        const file = path.join(screenshots, `${originals ? "before" : "after"}-${testCase}-${viewport.width}.png`);
        if (region) await region.screenshot({path:file}); else await page.screenshot({path:file, fullPage:true});
      }
      if (testCase === "applications-list") {
        for (const [value,label] of Object.entries({review:"高風險優先",submittedAtAsc:"最早送出優先",submittedAtDesc:"最新送出優先",ASSIGNED:"已指派",UNASSIGNED:"未指派",TODAY:"今天",OLDER_THAN_2_DAYS:"超過 2 天"})) {
          expect(await page.locator(`option[value="${value}"]`).textContent()).toBe(label);
        }
      } else if (testCase === "action-buttons") {
        const actions = page.locator("[data-row-id]:visible a");
        expect(await actions.allTextContents()).toEqual(["審核","查看"]);
        expect(await actions.evaluateAll(links => links.map(link => link.getAttribute("href")))).toEqual(rows.map(row => "/admin/merchant-applications/" + row.id));
      } else if (testCase === "status-badges") {
        const badges = page.locator("[data-row-id]:visible .rounded-full");
        expect(await badges.allTextContents()).toEqual(["等待審核","低","已核准","低"]);
      } else if (testCase === "dates") {
        expect(await record.innerText()).toContain("2026/12/03 01:05");
        expect(await page.locator("main").innerText()).toContain("台北時間");
      } else if (testCase === "application-detail") {
        const main = await page.locator("main").innerText();
        for (const label of ["等待審核","2026/12/03 01:05","2026/12/09","台北時間"]) expect(main).toContain(label);
      } else if (testCase === "e-invoice") {
        const main = page.locator("main");
        expect(await main.innerText()).toContain("已找到官方文件");
        expect(await main.innerText()).toContain("綠界電子發票介接規格尚待驗證");
        const details = main.locator("details").filter({hasText:"ECPAY_EINVOICE_CONTRACT_NOT_VERIFIED"});
        expect(await details.locator("summary").innerText()).toBe("技術代碼");
        await details.locator("summary").click();
        const raw = details.locator("code");
        expect(await raw.isVisible()).toBe(true);
        const style = await raw.evaluate(el => ({family:getComputedStyle(el).fontFamily, size:getComputedStyle(el).fontSize}));
        expect(style.family).toContain("Geist Mono");
        expect(style.size).toBe("12px");
        if (screenshots) await details.screenshot({path:path.join(screenshots, `after-e-invoice-code-${viewport.width}.png`)});
      } else if (testCase === "e-invoice-english") {
        expect(await page.locator("main h1").innerText()).toBe("Electronic invoice integrations");
        expect(await page.locator("main").innerText()).toContain("ECPay e-invoice specification awaiting verification");
      } else if (testCase === "unknown-code") {
        expect(await page.locator("main").innerText()).toContain("尚無對應說明");
        const details = page.locator("details").filter({hasText:"FUTURE_STAGE"});
        await details.locator("summary").click();
        expect(await details.locator("code").innerText()).toBe("FUTURE_STAGE");
      } else if (testCase === "billing-overview") {
        expect(await page.locator("main h1").innerText()).toBe("平台帳務總覽");
        expect(await page.locator("main").innerText()).toContain("2026/12/03 01:05 · 台北時間");
      } else if (testCase === "health") {
        expect(await page.locator("main").innerText()).toContain("2026/12/03 01:05");
        expect(await page.locator("main").innerText()).toContain("Taipei time");
        expect(await page.locator("main h1").innerText()).toBe("Production health dashboard");
      } else if (testCase === "subscription-detail" || testCase === "invoice-detail") {
        const header = await page.locator("main header").innerText();
        expect(header).toContain("2026/12/03");
        expect(header).toContain(testCase === "subscription-detail" ? "啟用" : "已付");
      } else {
        const english = testCase === "shell-english";
        expect(await page.locator("html").getAttribute("lang")).toBe(english ? "en" : "zh-TW");
        expect(await page.locator("nav").getAttribute("aria-label")).toBe(english ? "Platform administration navigation" : "平台管理導覽");
        expect(await page.locator("main h1").textContent()).toBe(english ? "Merchant application review" : "商家申請審核");
      }
    } finally { await page.close(); }
  }, 30000);
});
