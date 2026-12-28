import { createRoot } from "react-dom/client";
import { useRef, useState } from "react";
import * as layout from "@/app/layout";
import { MessageTestProvider } from "@/test/message-test-provider";
import { AdminBillingHeader } from "@/components/admin-billing-header";
import { AdminMerchantApplicationTable } from "@/components/admin-merchant-application-table";
import { MerchantWorkspaceHeader } from "@/components/merchant-workspace-header";
import { KitchenNavigation } from "@/components/kitchen-navigation";
import { StorefrontModeNav } from "@/app/store/[identifier]/storefront-mode-nav";
import { QrOrderFlowPresentation } from "@/components/qr-order-flow-presentation";
import { StaffOrderBoardToolbar } from "@/components/staff-order-board-presentation";
import { StaffOrderComposer } from "@/components/staff-order-composer";
import { ExpenseCorrectionDialog } from "@/components/operating-profit-dashboard";
import { SupplyActionDialog } from "@/components/supply-lite-manager";
import { Editor } from "@/components/shared-catalog-manager";
import { MerchantProducts } from "@/components/merchant-products";
import { StallSpecialClosuresManager } from "@/components/stall-special-closures-manager";
import { PwaRuntime } from "@/components/pwa-runtime";
import { PwaUpdateController } from "@/components/pwa-update-controller";
import { useOperationsLocale } from "@/components/operations-locale";
import { qrOrderMessages } from "@/lib/qr-order-i18n";
import { deliveryOrderMessages } from "@/lib/delivery-order-i18n";

const stall = { id: "stall", organizationId: "shop", name: "今日便當", slug: "bento", location: "外帶點餐", currency: "TWD", fulfillmentType: "TAKEOUT" };
const workspace = { id: "shop", name: "便當店", businessName: "便當店", operatingMode: "SINGLE_STALL", roles: ["ORGANIZATION_OWNER"], canUseAllStalls: true, stalls: [{ ...stall, roles: ["ORGANIZATION_OWNER"], isActive: true }] };
const product = { id: "rice", name: "蔬菜便當", price: 85, category: "主餐", description: "當日手作", isOrderDiscountEligible: true, noteGroups: [], bundleChoiceGroups: [] };
const spice = {
  id: "spice", name: "配料", selectionMode: "MULTIPLE", isRequired: false, minSelections: 0, maxSelections: 2, translations: [],
  options: Array.from({ length: 12 }, (_, i) => ({ id: "side-" + i, name: "配料 " + (i + 1), priceDelta: 0, translations: [] })),
};
const setMeal = { ...product, id: "set", kind: "BUNDLE", bundleChoiceGroups: [{
  id: "side", name: "Side", minSelections: 1, maxSelections: 1,
  options: [{ id: "fries", name: "Fries", quantity: 1, priceDelta: 0 }],
}] };
const configurable = { ...product, id: "custom", name: "自選便當", noteGroups: [spice] };
const session = { expiresAt: new Date(Date.now() + 30 * 60_000).toISOString(), stall, products: [product], estimatedWaitMinMinutes: 5, estimatedWaitMaxMinutes: 10, limits: { maxNoteLength: 100 } };
const available = { enabled: true, reason: "" };
const locale = document.documentElement.lang;

function Consumer({ configure = false, empty = false, meal = false }) {
  const item = meal ? setMeal : configurable;
  const [cartOpen, setCartOpen] = useState(false);
  const [step, setCartStep] = useState("CART");
  const [quantity, setQuantity] = useState(empty ? 0 : 1);
  const checkoutHeadingRef = useRef(null);
  return <QrOrderFlowPresentation controller={{
    session, sessionReady: true, orderingAvailability: "AVAILABLE", locale, copy: qrOrderMessages[locale], deliveryCopy: deliveryOrderMessages[locale],
    orderingEnabled: true, activeOrderingMode: "DEFAULT", entryChannel: "QR", availableLocales: [locale],
    visibleProducts: [configure ? item : product], categories: ["主餐"], localizedCategory: value => value,
    localizedProduct: value => value, localizedOptionName: option => option.name, bundleChoiceLabel: option => option.name, fulfillment: {}, localizedGroupName: group => group.name, configuringProductId: configure ? item.id : null,
    productDrafts: configure ? { [item.id]: { quantity: 1, noteOptionIds: [], bundleChoiceIds: meal ? ["fries"] : [] } } : {}, editingLineIds: {},
    customerNote: "", customerName: "", customerPhone: "", deliveryAddress: "", checkoutHeadingRef,
    cartLines: quantity ? [{ id: "line", productId: product.id, quantity, noteOptionIds: [], bundleChoiceIds: [] }] : [],
    totalQuantity: quantity, total: quantity * product.price, cartDialogOpen: cartOpen, cartOpen, setCartOpen,
    activeCartStep: step, setCartStep, closeCart: () => setCartOpen(false),
    updateQuantity: (_id, next) => setQuantity(next), setSessionTimePhase: () => {},
  }} />;
}

function Admin() {
  return <><AdminBillingHeader displayName="平台管理員" /><main className="mx-auto max-w-7xl px-4">
    <h1 className="mt-4 text-2xl font-semibold">商家申請審核</h1>
    <AdminMerchantApplicationTable initialInput={{ page: 1, pageSize: 10, sort: "review" }} readLabels={{}} />
  </main></>;
}

const noAction = () => {};
const limits = { maxItemQuantity: 20, maxUniqueProducts: 20, maxTotalQuantity: 20, maxNoteLength: 100 };
const catalog = { products: [product, configurable], tables: [], fulfillmentSlots: ["2030-01-01T04:00:00Z"], limits };
function StaffHeader() {
  const { t } = useOperationsLocale();
  return <StaffOrderBoardToolbar stall={stall} account={{ role: "STAFF", displayName: "店員" }} modules={{}}
    cashShift={{ data: null, opened: noAction, refresh: async () => {} }}
    orderCatalog={catalog} workModeDestinations={[]} query="" viewMode="TICKETS" t={t} actions={{}} />;
}
const screens = {
  staff: <StaffHeader />,
  composer: <StaffOrderComposer stall={stall} account={{ role: "STAFF" }} catalog={catalog} modules={{ delivery: true }} paymentOptions={[]} discountOptions={[]} />,
  offline: <PwaRuntime><main /></PwaRuntime>,
  update: <PwaUpdateController activeMutationsRef={{ current: 0 }} />,
  expense: <ExpenseCorrectionDialog target={{ expenseDate: "2026-12-01", amount: 100 }} stalls={[]} fieldErrors={{}} />,
  supply: <SupplyActionDialog title="進貨單" description="進貨明細" onClose={noAction}><p>測試品項</p></SupplyActionDialog>,
  catalog: <Editor title="商品目錄" fullScreen onClose={noAction}><p>測試品項</p></Editor>,
  products: <MerchantProducts stall={{ ...stall, code: "bento", orderingState: "OPEN" }} products={[]} sourceStalls={[]} account={{ role: "STAFF" }} appBaseUrl="https://example.invalid" />,
  closures: <StallSpecialClosuresManager stallId="stall" initialClosures={[]} />,
  admin: <Admin />,
  merchant: <MerchantWorkspaceHeader workspaces={[workspace]} displayName="店主" routeContext={{ organizationId: "shop" }} showBilling />,
  consumer: <Consumer />,
  meal: <Consumer configure meal />,
  customize: <Consumer configure />,
  empty: <Consumer empty />,
  kitchen: <KitchenNavigation active="BOARD" stall={stall} canManage={false} workModeDestinations={[]} />,
  storefront: <><StorefrontModeNav identifier="bento" currentView="menu" availability={{ menu: available, pickup: available, delivery: available }} searchParams={{}} locale={locale} /><Consumer /></>,
};

window.stallorderViewport = Reflect.get(layout, "viewport");
createRoot(document.getElementById("root")).render(
  <MessageTestProvider initialLocale={locale}>{screens[document.body.dataset.screen]}</MessageTestProvider>
);
