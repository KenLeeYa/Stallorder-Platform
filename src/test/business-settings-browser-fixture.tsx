import { createRoot } from "react-dom/client";
import { StallBusinessHoursManager } from "@/components/stall-business-hours-manager";
import { StallModulesManager, type ModuleState } from "@/components/stall-modules-manager";
import { StallSettingsShell } from "@/components/stall-settings-shell";
import { MessageTestProvider } from "@/test/message-test-provider";

export type SettingsBrowser = Window & {
  screenName: "hours" | "payments";
  calls: { url: string; method?: string; body: unknown }[];
};

const fixture = window as unknown as SettingsBrowser;
const locale = document.documentElement.lang === "en" ? "en" : "zh-TW";
const state: ModuleState = {
  settings: {
    dineInEnabled: false, deliveryModuleEnabled: false, deliveryCustomerNotice: "", staffDeliveryEnabled: false,
    printModuleEnabled: false, kdsModuleEnabled: false, paymentModuleEnabled: true, discountModuleEnabled: false,
    discountApprovalThresholdBps: 0, takeoutPreorderEnabled: false, checkoutUpsellEnabled: false,
    checkoutUpsellProductIds: [], preorderMinLeadMinutes: 0, preorderMaxDays: 1, preorderSlotMinutes: 15,
    lotteryEnabled: false, lotteryCampaignName: "", lotteryProductIds: [], lotteryDiscountOptionId: null,
    lotteryDiscountWinRateBps: 0, lotteryDiscountChances: [], lotterySpendRewardEnabled: false,
    lotterySpendThresholdAmount: 0, lotteryFestivalRewardEnabled: false, lotteryFestivalStartsOn: null,
    lotteryFestivalEndsOn: null, lotteryFestivalCampaigns: [], lotteryBirthdayRewardEnabled: false,
    enabledLocales: ["zh-TW"],
  },
  floors: [], tables: [], upsellProducts: [], discounts: [],
  paymentOptions: [
    { id: "cash", name: "Cash", code: "CASH", kind: "CASH", sortOrder: 1, isEnabled: true },
    { id: "card", name: "QA Card", code: "CARD", kind: "CUSTOM", sortOrder: 2, isEnabled: true },
  ],
};

fixture.calls = [];
window.fetch = async (input, init) => {
  const call: SettingsBrowser["calls"][number] = {
    url: input instanceof Request ? input.url : String(input),
    method: init?.method ?? (input instanceof Request ? input.method : "GET"),
    body: init?.body,
  };
  fixture.calls.push(call);
  const body = typeof init?.body === "string" ? JSON.parse(init.body) : null;
  call.body = body;
  if (body?.operation !== "DELETE_PAYMENT_OPTION") return Response.json({}, { status: 400 });
  return Response.json({ state: {
    ...state, paymentOptions: state.paymentOptions.filter(option => option.id !== body.paymentOptionId),
  } });
};

createRoot(document.getElementById("root")!).render(
  <MessageTestProvider initialLocale={locale}>
    <main className="mx-auto min-h-[calc(100vh-76px)] max-w-4xl px-4 py-7 md:px-8">
      <StallSettingsShell showToolbar={false}>
        {fixture.screenName === "hours"
          ? <StallBusinessHoursManager stallId="qa" initialHours={[]} />
          : <StallModulesManager view="payments" stallId="qa" stallCode="QA" appUrl="https://example.invalid" initialState={state} />}
      </StallSettingsShell>
    </main>
  </MessageTestProvider>,
);
