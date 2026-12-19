import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const source = readFileSync(fileURLToPath(new URL("./index.ts", import.meta.url)), "utf8")
  .replaceAll("\r\n", "\n");

describe("create-order-session lightweight query plan", () => {
  it("runs menu queries only when the menu is requested", () => {
    const planStart = source.indexOf("const fullMenuQueries = parsed.data.includeMenu");
    const lightweightReturn = source.indexOf("if (!parsed.data.includeMenu)", planStart);
    const plan = source.slice(planStart, lightweightReturn);

    expect(planStart).toBeGreaterThan(-1);
    expect(lightweightReturn).toBeGreaterThan(planStart);
    expect(plan).toContain("parsed.data.includeMenu");
    expect(plan).toContain('admin.from("stalls")');
    expect(plan).toContain("ordering_settings:stall_ordering_settings(checkout_upsell_enabled, checkout_upsell_product_ids, lottery_campaign_name, lottery_spend_reward_enabled, lottery_spend_threshold_amount, lottery_festival_reward_enabled, lottery_festival_starts_on, lottery_festival_ends_on)");
    expect(plan).toContain('admin.from("stall_products")');
    expect(plan).toContain('admin.from("stall_lottery_campaigns")');
    expect(plan).toContain("), 3)");
    expect(plan).not.toContain('admin.from("stall_ordering_settings")');
    expect(plan).not.toContain('admin.from("qr_codes")');
    expect(plan).not.toContain('admin.from("dining_tables")');
  });

  it("keeps the baseline lightweight session path within the four-query golden budget", () => {
    const handlerStart = source.indexOf("Deno.serve");
    const planStart = source.indexOf("const fullMenuQueries = parsed.data.includeMenu");
    const lightweightReturn = source.indexOf("if (!parsed.data.includeMenu)");
    const baselinePath = source.slice(handlerStart, planStart);

    expect(handlerStart).toBeGreaterThan(-1);
    expect(planStart).toBeGreaterThan(handlerStart);
    expect(lightweightReturn).toBeGreaterThan(handlerStart);
    expect(baselinePath.match(/timing\.measureDb/g)).toHaveLength(4);
    expect(4).toBeLessThanOrEqual(6);
  });

  it("runs canonical preflight before the unchanged session transaction", () => {
    const canonicalPreflight = source.indexOf(
      '"public_order_preflight_with_special_closure"',
    );
    const scheduleValidation = source.indexOf('admin.rpc("issue_idempotent_order_session_with_schedule_targeted"');
    const lightweightReturn = source.indexOf("if (!parsed.data.includeMenu)");
    const fullMenuBinding = source.indexOf("const [stallQuery, stallProductsQuery, festivalCampaignsQuery]", lightweightReturn);

    expect(canonicalPreflight).toBeGreaterThan(-1);
    expect(scheduleValidation).toBeGreaterThan(-1);
    expect(scheduleValidation).toBeGreaterThan(canonicalPreflight);
    expect(lightweightReturn).toBeGreaterThan(scheduleValidation);
    expect(fullMenuBinding).toBeGreaterThan(lightweightReturn);
    expect(source).not.toContain('admin.rpc("issue_idempotent_order_session_with_schedule",');
    expect(source).not.toContain('throw new HttpInputError("TABLE_UNAVAILABLE", 409)');
    expect(source).not.toContain('throw new HttpInputError("DELIVERY_UNAVAILABLE", 409)');
  });

  it("returns every enabled QR catalog locale without a completeness gate", () => {
    expect(source).toContain('admin.from("product_category_translations")');
    expect(source).toContain('admin.from("product_group_translations")');
    expect(source).toContain("categoryTranslations: product.categoryTranslations");
    expect(source).toContain("groupTranslations: product.groupTranslations");
    expect(source).toContain("supportedLocales: supportedCatalogLocales(enabledLocales)");
  });

  it("returns checkout recommendations without adding a menu query", () => {
    expect(source).toContain("checkoutUpsell: {");
    expect(source).toContain("orderingSettings?.checkout_upsell_enabled === true");
    expect(source).toContain("orderingSettings?.checkout_upsell_product_ids");
  });

  it("returns campaign eligibility only for live non-delivery sessions", () => {
    expect(source).toContain('const lotteryChannelAllowed = orderingMode === "DEFAULT"');
    expect(source).toContain('&& settings.lottery_enabled === true');
    expect(source).toContain('qrContext.fulfillment_type_context !== "DELIVERY"');
    expect(source).toContain("lotteryReward: {");
    expect(source).toContain("spendEnabled: lotteryChannelAllowed");
    expect(source).toContain("festivalEnabled: lotteryChannelAllowed");
    expect(source).toContain("festivalActive: lotteryFestivalActive");
  });

  it("returns sold-out products for display while keeping bundle components saleable-only", () => {
    expect(source).toContain("is_enabled, is_sold_out");
    expect(source).toContain("assignment.is_enabled && product.is_active");
    expect(source).toContain("const isSoldOut = manualProductPauseActive(assignment?.is_sold_out === true, assignment?.sold_out_until) || assignment?.stock_remaining === 0 || !product.is_active");
    expect(source).toContain("&& !manualProductPauseActive(assignment.is_sold_out, assignment.sold_out_until)");
  });
});
