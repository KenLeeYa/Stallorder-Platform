import { describe, expect, it } from "vitest";
import { applicationReadInputSchema } from "@/lib/operations-read-contract";
import { invoiceEnvironments, invoiceLifecycleStatuses, invoiceOperationTypes, invoiceProviderCodes } from "@/server/e-invoice/e-invoice-provider";
import { invoiceProviderDefinitions } from "@/server/e-invoice/provider-definitions";
import { merchantApplicationRiskReasons } from "@/server/merchant-applications/application-risk";
import { describeAdminCode } from "./admin-wording";

const filters = applicationReadInputSchema.shape;
const codes = new Set([
  ...filters.status.unwrap().options, ...filters.riskLevel.unwrap().options,
  ...filters.duplicateReason.unwrap().options, ...filters.reviewer.unwrap().options,
  ...filters.submitted.unwrap().options, ...filters.sort.unwrap().options,
  ..."NIGHT_MARKET_STALL FOOD_TRUCK MARKET_STALL POPUP_STORE SMALL_RESTAURANT BEVERAGE_SHOP SUBSCRIPTION_MIGRATED_TO_PAYG PAYG_INVOICE_CLOSED PAYG_USAGE_REBUILT".split(" "),
  ...merchantApplicationRiskReasons,
  ..."BASE_PLAN ADDITIONAL_STALL EXCESS_ORDER ORDER_PACKAGE ADD_ON CUSTOM_SERVICE CREDIT DISCOUNT PAYG_USAGE BANK_TRANSFER CASH LINE_PAY_MANUAL OTHER PHONE EMAIL".split(" "),
  ...invoiceEnvironments, ...invoiceLifecycleStatuses, ...invoiceOperationTypes,
  ...invoiceProviderDefinitions.flatMap(row => [row.contractStatus, row.liveBlocker]),
  ..."ARCHITECTURE_READY LOCAL_MOCK_READY TRIALING ACTIVE PAST_DUE GRACE_PERIOD SUSPENDED CANCELLED DRAFT OPEN PAID VOID OVERDUE PENDING ENDED PENDING_VERIFICATION VERIFIED REJECTED VOIDED NOT_CONFIGURED CONFIGURED VALIDATING SANDBOX_READY PILOT_READY PRODUCTION_READY DEGRADED DISABLED ERROR RUNNING SUCCEEDED FAILED RETRY_SCHEDULED DEAD_LETTERED".split(" "),
]);
describe("admin status and filter labels", () => {
  it.each([...codes])("has readable Chinese and English for %s", code => {
    const zh = describeAdminCode("zh-TW", code);
    const en = describeAdminCode("en", code);
    expect(zh.label).toMatch(/\p{Script=Han}|^LINE Pay$/u);
    expect(en.label).toMatch(/[a-z]/);
    expect(en.label).not.toBe(code);
    expect([zh.technicalCode, en.technicalCode]).toEqual([null, null]);
  });
  it("preserves the LINE brand in both languages", () => {
    for (const locale of ["zh-TW", "en"] as const) expect(describeAdminCode(locale, "LINE")).toEqual({label:"LINE", technicalCode:null});
  });
  it("distinguishes invoice states from queue actions", () => {
    expect(describeAdminCode("zh-TW", "VOID", "operation").label).toBe("作廢發票");
    expect(describeAdminCode("en", "OPEN", "invoice").label).toBe("Awaiting payment");
    expect(describeAdminCode("zh-TW", "VOID", "invoice").label).toBe("已作廢");
  });
  it.each(invoiceProviderCodes)("uses the provider meaning for %s", code => {
    for (const locale of ["en", "zh-TW"] as const) expect(describeAdminCode(locale, code, "provider").technicalCode).toBeNull();
  });
  it.each(["UNKNOWN_FUTURE_STATE", "constructor", "__proto__"])("preserves unknown %s separately", code => {
    expect(describeAdminCode("zh-TW", code)).toEqual({label:"尚無對應說明", technicalCode:code});
    expect(describeAdminCode("en", code)).toEqual({label:"Description unavailable", technicalCode:code});
  });
});
