import { StaffOrderComposer } from "@/components/staff-order-composer";
import { createRoot } from "react-dom/client";
import StaffPage from "@/app/staff/[stallSlug]/page";
import NotFound from "@/app/not-found";
import { MessageTestProvider } from "@/test/message-test-provider";

export type Scenario = {
  composer?: boolean;
  cash?: "closed" | "open" | "unavailable" | "offline" | "view";
  role?: "STAFF" | "STALL_MANAGER";
  kds?: boolean;
  payment?: boolean;
  reject?: boolean;
  table?: boolean;
  locale?: "zh-TW" | "en";
};
declare global {
  interface Window {
    scenario: Scenario;
    staffBoardCalls: { path: string; method: string; body?: Record<string, unknown> }[];
  }
}

export const stall = { id: "stall-1", organizationId: "org-1", slug: "demo", name: "測試攤位", currency: "TWD", timezone: "Asia/Taipei" };
export const role = window.scenario.role ?? "STALL_MANAGER";
export const modules = { kds: window.scenario.kds ?? true, payment: window.scenario.payment ?? true, dineIn: true, delivery: false, print: false, discount: false, discountApprovalThresholdBps: 8000 };
export const paymentOptions = [{ id: "cash", name: "現金", kind: "CASH" }, { id: "card", name: "刷卡", kind: "CARD" }];
export const configuration = { modules, paymentOptions, discountOptions: [], catalog: null, businessDayCutoffHour: 0 };
export const rawOrder = {
  id: "order-1", orderNo: "TEST-001", source: "QR_MENU", status: "READY", paymentStatus: "UNPAID",
  fulfillmentType: "TAKEOUT", customerName: "測試顧客", subtotal: 100, total: 100, discountAmount: 0,
  createdAt: new Date(), confirmationExpiresAt: new Date(), fulfillmentTimeState: "NOT_REQUESTED",
  printJobs: [], items: [{ id: "item-1", name: "測試餐點", unitPrice: 100, quantity: 1, isOrderDiscountEligible: true, status: "READY", noteOptions: [] }],
};

export const orders = window.scenario.table ? ["1", "2"].map(id => ({
  ...rawOrder, id: "order-" + id, orderNo: "TEST-00" + id, diningTableId: "table-1", tableLabel: "A1", fulfillmentType: "DINE_IN",
  items: rawOrder.items.map(item => ({ ...item, id: "item-" + id, status: "SERVED" })),
})) : [rawOrder];

async function mount() {
  window.staffBoardCalls = [];
  let open = window.scenario.cash === "open";
  let clockedIn = false;
  window.fetch = async (input, init) => {
    const path = String(input);
    const method = init?.method ?? "GET";
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    window.staffBoardCalls.push({ path, method, body });
    if (window.scenario.composer && method === "POST") throw new TypeError("offline fixture");
    if (path.includes("/completed-orders?")) return Response.json({
      orders: [{
        ...rawOrder, orderNo: "PAID-001", status: "COMPLETED", paymentStatus: "PAID",
        completedAt: new Date(), payment: { method: "CASH", status: "PAID", methodLabel: "現金" },
      }], paymentOptions: [],
    });
    if (path.endsWith("/cash-shifts")) {
      if (window.scenario.cash === "offline") throw new TypeError("offline fixture");
      if (window.scenario.cash === "unavailable") return Response.json({}, { status: 403 });
      if (method === "POST") open = true;
      return Response.json({ state: { openShift: open ? { id: "shift-1" } : null }, permissions: { canManage: window.scenario.cash !== "view" } });
    }
    if (path.endsWith("/attendance")) {
      if (method === "POST") {
        clockedIn = true;
        return Response.json({ event: { decision: "ACCEPTED", riskCodes: [] } });
      }
      return Response.json({ state: clockedIn ? "CLOCKED_IN" : "CLOCKED_OUT", policy: { requireRotatingCode: false }, challenge: { token: "" } });
    }
    if (path.endsWith("/pos-configuration")) return Response.json(configuration);
    if ((path.endsWith("/orders/order-1") || path.endsWith("/table-checkout")) && method === "PATCH") {
      return window.scenario.reject
        ? Response.json({ error: "some other text", code: "ACTIVE_SHIFT_REQUIRED" }, { status: 409 })
        : Response.json({});
    }
    return Response.json({}, { status: 404 });
  };
  const root = createRoot(document.getElementById("root")!);
  if (window.scenario.composer) {
    root.render(<MessageTestProvider initialLocale="zh-TW">
      <StaffOrderComposer stall={stall} account={{ role }} modules={modules} discountOptions={[]}
        paymentOptions={[{ id: "cash", kind: "CASH", name: "現金" }]}
        onCreated={() => undefined} onClose={() => undefined}
        catalog={{
          invoiceCheckout: { enabled: true, testOnly: true, choices: {
            cloud: false, mobileBarcode: true, memberCarrier: false, business: true, donation: false, paper: false,
          } },
          products: [{ id: "tea", name: "茶", price: 50, category: "飲料", description: "", imageUrl: null, isOrderDiscountEligible: true, noteGroups: [] }],
          tables: [], fulfillmentSlots: [],
          limits: { maxItemQuantity: 10, maxUniqueProducts: 10, maxTotalQuantity: 20, maxNoteLength: 100 },
        }} />
    </MessageTestProvider>);
    return;
  }
  if (window.scenario.locale) {
    root.render(await NotFound());
    return;
  }
  // Resolve the server Suspense child with fixture repositories before mounting the actual client tree.
  const page = await StaffPage({ params: Promise.resolve({ stallSlug: stall.slug }) });
  const content = page.props.children;
  root.render(<MessageTestProvider initialLocale="zh-TW">{await content.type(content.props)}</MessageTestProvider>);
}

void mount();
