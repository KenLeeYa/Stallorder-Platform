import { randomUUID } from "node:crypto";
import {
  expect,
  test,
  type Locator,
  type Page,
  type TestInfo,
} from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { createEnglishOrderCatalogFixture } from "./english-order-catalog-fixture";
import {
  expectStaffBoardReady,
  qrProductSelectionControl,
} from "./local-navigation";

const password = "StallOrderDemo!2026";
const tableQrToken = "qa-dine-" + randomUUID();
const tableCode = "QA" + Date.now().toString().slice(-5);
const tableLabel = tableCode + " 桌";
let tableId = "";
let floorId = "";
const floorName = tableCode + " 驗收區";
const prisma = new PrismaClient();
let restoreEnglishCatalog: (() => Promise<void>) | undefined;
const organizationId = "11111111-1111-4111-8111-111111111111";
const stallId = "22222222-2222-4222-8222-222222222222";
const customerName = `內用 QA ${Date.now()}`;
const mobileViewport = { width: 390, height: 844 };
const compactViewport = { width: 320, height: 568 };
let cashShiftId = "";
let ownsCashShift = false;
let createdOrderId = "";
let originalAcknowledgmentThresholdMinutes: number | null = null;
let originalStall: Awaited<ReturnType<typeof loadStall>> | null = null;
let originalTableQrCode: Awaited<ReturnType<typeof loadTableQrCode>> | null =
  null;
let originalBusinessHours: Awaited<ReturnType<typeof loadBusinessHours>> = [];

async function loadStall() {
  return prisma.stall.findUniqueOrThrow({
    where: { id: stallId },
    select: {
      orderingEnabled: true,
      orderingState: true,
      businessStatus: true,
      isSoldOut: true,
    },
  });
}

async function loadTableQrCode() {
  return prisma.qrCode.findUniqueOrThrow({
    where: { token: tableQrToken },
    select: { id: true, state: true, expiresAt: true },
  });
}

async function loadBusinessHours() {
  return prisma.stallBusinessHour.findMany({
    where: { stallId },
    select: { id: true, opensAt: true, closesAt: true, isClosed: true },
    orderBy: { dayOfWeek: "asc" },
  });
}

test.beforeAll(async ({ playwright }) => {
  restoreEnglishCatalog = await createEnglishOrderCatalogFixture(prisma, playwright);
  await prisma.order.deleteMany({
    where: { stallId, customerName: { startsWith: "內用 QA " } },
  });
  const staleShifts = await prisma.cashShift.findMany({
    where: { stallId, note: "Dine-in E2E 班次" },
    select: { id: true },
  });
  const staleShiftIds = staleShifts.map((shift) => shift.id);
  if (staleShiftIds.length > 0) {
    await prisma.cashShiftReview.deleteMany({
      where: { cashShiftId: { in: staleShiftIds } },
    });
    await prisma.cashShift.deleteMany({ where: { id: { in: staleShiftIds } } });
  }
  const floor = await prisma.diningFloor.create({ data: { organizationId, stallId, name: floorName, sortOrder: 999 } });
  floorId = floor.id;
  const table = await prisma.diningTable.create({ data: {
    organizationId, stallId, code: tableCode, label: tableLabel, floorId: floor.id,
    serviceState: "EMPTY", seatedAt: null,
  } });
  tableId = table.id;
  const version = await prisma.qrCode.aggregate({ where: { stallId }, _max: { tokenVersion: true } });
  await prisma.qrCode.create({ data: {
    organizationId, stallId, diningTableId: tableId, token: tableQrToken,
    tokenVersion: (version._max.tokenVersion ?? 0) + 1, label: "Dine-in E2E table",
  } });
  const [capacity, stall, tableQrCode, businessHours] = await Promise.all([
    prisma.stallCapacitySettings.findUniqueOrThrow({
      where: { stallId },
      select: { acknowledgmentThresholdMinutes: true },
    }),
    loadStall(),
    loadTableQrCode(),
    loadBusinessHours(),
  ]);
  originalAcknowledgmentThresholdMinutes =
    capacity.acknowledgmentThresholdMinutes;
  originalStall = stall;
  originalTableQrCode = tableQrCode;
  originalBusinessHours = businessHours;
  await prisma.$transaction([
    prisma.stallCapacitySettings.update({
      where: { stallId },
      data: { acknowledgmentThresholdMinutes: 1 },
    }),
    prisma.stall.update({
      where: { id: stallId },
      data: {
        orderingEnabled: true,
        orderingState: "OPEN",
        businessStatus: "OPEN",
        isSoldOut: false,
      },
    }),
    prisma.qrCode.update({
      where: { id: tableQrCode.id },
      data: { state: "ACTIVE", expiresAt: null },
    }),
    prisma.stallBusinessHour.updateMany({
      where: { stallId },
      data: { opensAt: "00:00", closesAt: "00:00", isClosed: false },
    }),
  ]);
  const activeShift = await prisma.cashShift.findFirst({
    where: { stallId, status: "OPEN" },
    select: { id: true },
    orderBy: { openedAt: "desc" },
  });
  cashShiftId = activeShift?.id ?? "";
});

test.afterAll(async () => {
  try {
    if (createdOrderId)
      await prisma.order.deleteMany({ where: { id: createdOrderId } });
    await prisma.order.deleteMany({ where: { stallId, customerName } });
    if (cashShiftId && ownsCashShift) {
      await prisma.cashShiftReview.deleteMany({ where: { cashShiftId } });
      await prisma.cashShift.deleteMany({ where: { id: cashShiftId } });
    }

    if (
      originalAcknowledgmentThresholdMinutes !== null &&
      originalStall !== null &&
      originalTableQrCode !== null
    ) {
      await prisma.$transaction([
        prisma.stallCapacitySettings.update({
          where: { stallId },
          data: {
            acknowledgmentThresholdMinutes:
              originalAcknowledgmentThresholdMinutes,
          },
        }),
        prisma.stall.update({ where: { id: stallId }, data: originalStall }),
        prisma.qrCode.update({
          where: { id: originalTableQrCode.id },
          data: {
            state: originalTableQrCode.state,
            expiresAt: originalTableQrCode.expiresAt,
          },
        }),
        ...originalBusinessHours.map((hour) =>
          prisma.stallBusinessHour.update({
            where: { id: hour.id },
            data: {
              opensAt: hour.opensAt,
              closesAt: hour.closesAt,
              isClosed: hour.isClosed,
            },
          }),
        ),
      ]);
    }
    await prisma.qrCode.deleteMany({ where: { token: tableQrToken } });
    if (tableId) await prisma.diningTable.deleteMany({ where: { id: tableId } });
    if (floorId) await prisma.diningFloor.deleteMany({ where: { id: floorId } });
  } finally {
    try { await restoreEnglishCatalog?.(); } finally { await prisma.$disconnect(); }
  }
});

async function login(page: Page, email: string) {
  await page.goto("/login");
  const emailLoginButton = page.getByRole("button", {
    name: "使用電子郵件與密碼登入",
    exact: true,
  });
  await waitForReactHydration(emailLoginButton);
  await emailLoginButton.click();
  await page.getByLabel("電子郵件").fill(email);
  await page.getByLabel("密碼").fill(password);
  const loginResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/auth/login") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "登入", exact: true }).click();
  expect((await loginResponse).status()).toBe(200);
  await expect(page).toHaveURL(
    /\/merchant\/dashboard\?organizationId=|\/staff\/|\/kitchen\?/,
  );
}

async function expectNoHorizontalOverflow(page: Page) {
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth + 1,
    ),
  ).toBe(true);
}

async function waitForReactHydration(control: Locator) {
  await expect
    .poll(
      () =>
        control.evaluate((element) =>
          Object.keys(element).some(
            (key) =>
              key.startsWith("__reactProps$") ||
              key.startsWith("__reactFiber$"),
          ),
        ),
      { message: "等待 React 完成控制項 hydration" },
    )
    .toBe(true);
}

async function captureMobileScreenshot(
  page: Page,
  testInfo: TestInfo,
  name: string,
) {
  await page.setViewportSize(mobileViewport);
  const path = testInfo.outputPath(`${name}-390x844.png`);
  await page.screenshot({ path });
  await testInfo.attach(name, { path, contentType: "image/png" });
}

async function verifyCompactViewport(page: Page, targets: Locator[]) {
  await page.setViewportSize(compactViewport);
  await expectNoHorizontalOverflow(page);
  for (const target of targets) {
    await expect(target).toBeVisible();
    await target.scrollIntoViewIfNeeded();
    await expect(target).toBeInViewport();
  }
  await page.setViewportSize(mobileViewport);
}

test("內用桌位從 QR 點餐連動廚房、出餐與折扣結帳", async ({
  browser,
  page,
}, testInfo) => {
  test.setTimeout(180_000);
  await page.setViewportSize(mobileViewport);
  await page.goto(`/q/${tableQrToken}`);
  await expect(
    page.getByRole("main").getByText(`內用 · ${tableLabel}`, { exact: true }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole("button", { name: "點餐語言" }).click();
  await page.getByRole("option", { name: "English", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Deep-Fried Chicken Cutlet" }),
  ).toBeVisible();
  const chickenCutlet = page.getByRole("article").filter({
    has: page.getByRole("heading", {
      name: "Deep-Fried Chicken Cutlet",
      exact: true,
    }),
  });
  await qrProductSelectionControl(
    chickenCutlet,
    "Deep-Fried Chicken Cutlet",
    "Increase Deep-Fried Chicken Cutlet",
  ).click();
  await page
    .getByTestId("qr-product-configuration")
    .getByRole("button", { name: "Add to cart", exact: true })
    .click();
  const cartLines = page
    .getByTestId("qr-cart-panel")
    .getByTestId("qr-cart-line");
  await expect(cartLines).toHaveCount(1);
  const sweetPotatoFries = page.getByRole("article").filter({
    has: page.getByRole("heading", { name: "Sweet Potato Fries", exact: true }),
  });
  await qrProductSelectionControl(
    sweetPotatoFries,
    "Sweet Potato Fries",
    "Increase Sweet Potato Fries",
  ).click();
  await page
    .getByTestId("qr-product-configuration")
    .getByRole("button", { name: "Add to cart", exact: true })
    .click();
  await expect(cartLines).toHaveCount(2);
  await expect(
    cartLines.filter({ hasText: "Deep-Fried Chicken Cutlet" }),
  ).toHaveCount(1);
  await expect(cartLines.filter({ hasText: "Sweet Potato Fries" })).toHaveCount(
    1,
  );
  await expectNoHorizontalOverflow(page);
  await captureMobileScreenshot(page, testInfo, "01-customer-qr-menu");
  await verifyCompactViewport(page, [
    page.getByTestId("qr-mobile-cart-summary"),
  ]);
  await page.getByTestId("qr-mobile-cart-summary").click();
  await expect(page.getByTestId("qr-cart-panel")).toHaveAttribute(
    "role",
    "dialog",
  );
  await page
    .getByRole("button", { name: "Continue to checkout", exact: true })
    .click();
  await expect(page.getByLabel("Customer name")).toHaveCount(0);
  await expect(page.getByLabel("Phone", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Order notes", { exact: true })).toBeVisible();
  await page
    .getByRole("checkbox", { name: /I understand the estimated wait/ })
    .check();
  await expect(
    page.getByRole("button", { name: "Place order", exact: true }),
  ).toBeEnabled({ timeout: 15_000 });

  const trackingResponse = page.waitForResponse((response) => {
    const path = new URL(response.url()).pathname;
    return response.status() === 200 && (path.endsWith("/get-public-order")
      || (path.startsWith("/api/public/orders/sto_") && response.request().method() === "GET"));
  });
  const createResponse = page.waitForResponse(
    (response) => {
      const pathname = new URL(response.url()).pathname;
      return (
        ["/create-public-order", "/api/public/orders"].some((path) =>
          pathname.endsWith(path),
        ) && response.request().method() === "POST"
      );
    },
  );
  await page.getByRole("button", { name: "Place order", exact: true }).click();
  const rewardPrompt = page.getByTestId("lottery-reward-eligibility-dialog");
  await expect.poll(async () => await rewardPrompt.isVisible() || /\/order\//.test(page.url())).toBe(true);
  const claimedReward = await rewardPrompt.isVisible();
  if (claimedReward) {
    await rewardPrompt.getByRole("button", { name: "Start lucky draw", exact: true }).click();
    const result = page.getByTestId("lottery-result-dialog");
    await expect(result).toHaveAttribute("data-phase", "result");
    await result.getByRole("button", { name: "Claim free item", exact: true }).click();
    await expect(result).not.toBeVisible();
    await page.getByRole("button", { name: "Place order", exact: true }).click();
  }
  const expectedLineCount = claimedReward ? 3 : 2;
  const createdResponse = await createResponse;
  expect(createdResponse.status()).toBe(201);
  const createOrderRequest = createdResponse.request().postDataJSON() as {
    clientOrderId?: string;
    customerName?: string;
    customerPhone?: string;
  };
  expect(createOrderRequest).toMatchObject({
    customerName: "",
    customerPhone: "",
  });
  expect(createOrderRequest.clientOrderId).toEqual(expect.any(String));
  createdOrderId = createOrderRequest.clientOrderId ?? "";
  const tracked = await (await trackingResponse).json();
  const latestTableOrder = await prisma.order.findFirstOrThrow({
    where: { stallId, diningTable: { code: tableCode } }, orderBy: { createdAt: "desc" },
  });
  expect(tracked.order.lastTableOrderAt).toBe(latestTableOrder.createdAt.toISOString());
  const orderedItems = await prisma.orderItem.findMany({ where: { orderId: createdOrderId } });
  expect(orderedItems).toHaveLength(expectedLineCount);
  expect(orderedItems.filter((item) => item.unitPrice > 0)).toHaveLength(2);
  if (claimedReward) {
    expect(orderedItems.filter((item) => item.lotteryDrawId)).toEqual([
      expect.objectContaining({ unitPrice: 0, quantity: 1, isOrderDiscountEligible: false }),
    ]);
  }
  await expect(page).toHaveURL(/\/order\//);
  const orderNumberLabel = await page
    .getByText(/^訂單 /)
    .first()
    .innerText();
  const orderNo = orderNumberLabel.replace(/^訂單 /, "");
  await expect(page.getByText("內用桌位", { exact: true })).toBeVisible();
  await expect(page.getByText(tableLabel, { exact: true })).toBeVisible();
  await expect(page.getByText("取餐驗證碼", { exact: true })).toHaveCount(0);
  await captureMobileScreenshot(page, testInfo, "02-customer-order-tracker");
  await verifyCompactViewport(page, [
    page.getByText("內用桌位", { exact: true }),
    page.getByRole("button", { name: "重新整理訂單" }),
  ]);

  const staffContext = await browser.newContext({
    locale: "zh-TW",
    timezoneId: "Asia/Taipei",
    viewport: { width: 390, height: 844 },
  });
  const staffPage = await staffContext.newPage();
  await login(staffPage, "staff@stallorder.test");
  await staffPage.goto("/staff/aming-chicken");
  await expectStaffBoardReady(staffPage);
  const staffMain = staffPage.getByRole("main");
  await expect(
    staffMain.getByRole("switch", { name: /新單提示音已(?:開啟|關閉)/ }),
  ).toBeVisible();
  await staffMain.getByPlaceholder("搜尋桌號、訂單編號或顧客").fill(tableCode);
  const staffOrder = staffMain
    .getByRole("article")
    .filter({ hasText: `訂單 ${orderNo}` });
  await expect(staffOrder).toContainText(`內用 · ${tableLabel}`);
  await staffOrder
    .getByRole("button", { name: "查看明細", exact: true })
    .click();
  const confirmationResponse = staffPage.waitForResponse((response) => {
    if (
      !new URL(response.url()).pathname.includes(
        "/api/stalls/aming-chicken/orders/",
      ) ||
      response.request().method() !== "PATCH"
    )
      return false;
    try {
      return (
        (response.request().postDataJSON() as { status?: string }).status ===
        "CONFIRMED"
      );
    } catch {
      return false;
    }
  });
  await staffOrder
    .getByRole("button", { name: "確認接單", exact: true })
    .click();
  expect((await confirmationResponse).status()).toBe(200);
  await expect(
    staffOrder.getByRole("button", { name: "確認接單", exact: true }),
  ).toHaveCount(0);
  await expect(staffOrder).toContainText("待製作");
  await captureMobileScreenshot(
    staffPage,
    testInfo,
    "03-staff-order-confirmed",
  );
  await verifyCompactViewport(staffPage, [
    staffOrder,
    staffOrder.getByText("待製作", { exact: true }).first(),
  ]);

  const kitchenContext = await browser.newContext({
    locale: "zh-TW",
    timezoneId: "Asia/Taipei",
    viewport: { width: 390, height: 844 },
  });
  const kitchenPage = await kitchenContext.newPage();
  await login(kitchenPage, "kitchen@stallorder.test");
  const kitchenOrder = kitchenPage
    .getByRole("article")
    .filter({ hasText: "#" + orderNo });
  await expect(kitchenOrder).toBeVisible();
  await expectNoHorizontalOverflow(kitchenPage);
  await expect(kitchenOrder).toContainText(`內用 ${tableLabel} · QR 點餐`);
  const startPreparationButton = kitchenOrder
    .getByRole("button", { name: "開始製作", exact: true })
    .first();
  const kitchenOrderItemsPane = kitchenPage
    .locator("#main-content")
    .getByTestId("kitchen-order-items-pane");
  await captureMobileScreenshot(kitchenPage, testInfo, "04-kitchen-kds-order");
  await verifyCompactViewport(kitchenPage, [
    kitchenOrderItemsPane,
    startPreparationButton,
  ]);
  await waitForReactHydration(startPreparationButton);
  await startPreparationButton.click();
  await expect(
    kitchenOrder.getByText("製作中", { exact: true }).first(),
  ).toBeVisible();
  const completeOrder = kitchenOrder.getByRole("button", { name: "整單完成", exact: true });
  await completeOrder.click();
  const confirmation = kitchenPage.getByRole("dialog", { name: /整單完成 #/u });
  await confirmation.getByRole("button", { name: "取消", exact: true }).click();
  await expect(completeOrder).toBeFocused();
  await completeOrder.click();
  await confirmation.getByRole("button", { name: "整單完成", exact: true }).click();
  await expect(
    kitchenOrder
      .getByTestId("kitchen-order-item-list")
      .getByText("已完成", { exact: true }),
  ).toHaveCount(expectedLineCount);
  await expect(
    kitchenOrder.getByRole("button", { name: "退回待製作", exact: true }),
  ).toHaveCount(0);

  await expect(
    staffOrder.getByText("待出餐", { exact: true }).first(),
  ).toBeVisible({ timeout: 10_000 });
  const reopenDetails = staffOrder.getByRole("button", {
    name: "查看明細",
    exact: true,
  });
  if (await reopenDetails.isVisible()) await reopenDetails.click();
  await expect(staffOrder.getByText("餐點完成", { exact: true })).toHaveCount(
    expectedLineCount,
    { timeout: 10_000 },
  );
  await staffPage.getByRole("link", { name: "桌位平面圖" }).click();
  await expect(staffPage).toHaveURL(/\/staff\/aming-chicken\/floor/);
  await expect(
    staffPage.getByRole("region", { name: "內用桌位平面" }),
  ).toBeVisible();
  await staffPage.getByRole("tab", { name: floorName, exact: true }).click();
  await staffPage.getByRole("button", { name: new RegExp(`^${tableLabel}，`) }).click();
  const tableDetail = staffPage.getByRole("region", { name: tableLabel });
  await expect(tableDetail).toContainText(`訂單 ${orderNo}`);
  const tableOrder = tableDetail
    .locator("article")
    .filter({ hasText: `訂單 ${orderNo}` });
  await tableOrder
    .getByRole("button", { name: `全部標記已出餐（${expectedLineCount}）`, exact: true })
    .click();
  await expect(tableOrder.getByText("已出餐", { exact: true })).toHaveCount(expectedLineCount);
  expect(
    await staffPage.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  ).toBe(true);
  const cashShiftApi = "/api/stalls/aming-chicken/cash-shifts";
  if (cashShiftId) {
    // Exercise the closed-shift UI without closing a retained demo shift.
    await staffPage.route(cashShiftApi, route => {
      if (route.request().method() !== "GET") return route.fallback();
      return route.fulfill({ json: { state: { openShift: null }, permissions: { canManage: true } } });
    });
  }
  await staffPage.getByRole("button", { name: "訂單看板" }).click();
  await expect(staffPage).toHaveURL(/\/staff\/aming-chicken$/);
  await expect(
    staffOrder.getByText("待結帳／交付", { exact: true }),
  ).toBeVisible();
  const summaryCheckoutButton = staffOrder
    .getByRole("button", { name: "結帳收款", exact: true })
    .first();
  await expect(summaryCheckoutButton).toBeVisible();
  const returnedOrderDetailsButton = staffOrder.getByRole("button", {
    name: "查看明細",
    exact: true,
  });
  await waitForReactHydration(returnedOrderDetailsButton);
  await returnedOrderDetailsButton.click();
  await expect(
    staffOrder.getByRole("button", { name: "收合", exact: true }),
  ).toHaveAttribute("aria-expanded", "true");
  await expect(staffOrder.getByText("已出餐", { exact: true })).toHaveCount(expectedLineCount);
  await expect(staffOrder.getByLabel("3 位數取餐碼")).toHaveCount(0);
  const shiftGuidanceText = "尚未開班，現金收款前請先開班。";
  const banner = staffPage.getByRole("status").filter({ hasText: shiftGuidanceText });
  await expect(banner.getByRole("button", { name: "開始開班", exact: true })).toBeVisible();
  await expect(staffPage.getByRole("dialog", { name: "現金開班", exact: true })).toHaveCount(0);
  const orderApi = `/api/stalls/aming-chicken/orders/${createdOrderId}`;
  let orderPatches = 0;
  staffPage.on("request", request => {
    if (request.method() === "PATCH" && new URL(request.url()).pathname === orderApi) orderPatches++;
  });
  await summaryCheckoutButton.click();
  const checkout = staffPage.getByRole("dialog", { name: "結帳收款" });
  const confirmPayment = checkout.getByRole("button", { name: "確認收款", exact: true });
  const guidance = checkout.getByRole("status").filter({ hasText: shiftGuidanceText });
  const openShiftLink = guidance.getByRole("link", { name: "開始開班", exact: true });
  await checkout.getByRole("button", { name: "現金", exact: true }).click();
  await expect(guidance).toBeVisible();
  await expect(openShiftLink).toHaveAttribute("href", "/staff/aming-chicken/cash");
  await expect(confirmPayment).toBeDisabled();
  await confirmPayment.evaluate((button: HTMLButtonElement) => button.click());
  if (cashShiftId) await staffPage.unroute(cashShiftApi);
  await openShiftLink.click();
  await expect(staffPage).toHaveURL(/\/staff\/aming-chicken\/cash$/);
  expect(orderPatches).toBe(0);

  if (!cashShiftId) {
    await staffPage.getByRole("button", { name: "開始現金班次", exact: true }).click();
    const openShift = staffPage.getByRole("dialog", { name: "開啟現金班次", exact: true });
    await openShift.getByLabel("開班金額").fill("0");
    await openShift.getByLabel("備註（選填）").fill("Dine-in E2E 班次");
    const opened = staffPage.waitForResponse(response =>
      new URL(response.url()).pathname === cashShiftApi && response.request().method() === "POST",
    );
    await openShift.getByRole("button", { name: "開始班次", exact: true }).click();
    const response = await opened;
    expect(response.status()).toBe(200);
    cashShiftId = (await response.json()).state.openShift.id;
    ownsCashShift = true;
    const feedback = staffPage.getByRole("dialog", { name: "操作已完成", exact: true });
    await expect(feedback).toContainText("現金班次已開啟。");
    await feedback.getByRole("button", { name: "我知道了", exact: true }).click();
  }
  await expect(staffPage.getByRole("heading", { name: "進行中的班次", exact: true })).toBeVisible();
  await staffPage.getByRole("button", { name: "返回訂單看板", exact: true }).click();
  await expect(staffPage).toHaveURL(/\/staff\/aming-chicken$/);
  await expectStaffBoardReady(staffPage);
  await summaryCheckoutButton.click();
  await checkout.getByRole("button", { name: "現金", exact: true }).click();
  await expect(guidance).toHaveCount(0);
  await expect(
    checkout.getByRole("button", { name: "LINE Pay" }),
  ).toBeVisible();
  await expect(
    checkout.getByRole("button", { name: "街口支付" }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(staffPage);
  await checkout.getByTestId("staff-discount-trigger").click();
  const discountDialog = staffPage.getByRole("dialog", { name: "結帳折扣" });
  await expect(discountDialog).toBeVisible();
  await discountDialog.getByRole("button", { name: "9 折" }).click();
  await checkout.getByRole("button", { name: "$500" }).click();
  await expect(checkout).toContainText("$135");
  await expect(checkout).toContainText("$365");
  await captureMobileScreenshot(staffPage, testInfo, "05-staff-checkout");
  await verifyCompactViewport(staffPage, [
    checkout,
    confirmPayment,
  ]);
  await staffPage.route(
    orderApi,
    async (route) => {
      if (route.request().method() !== "PATCH") return route.fallback();
      await route.fulfill({
        status: 409,
        contentType: "application/json",
        body: JSON.stringify({
          error: "班次狀態已變更。",
          code: "ACTIVE_SHIFT_REQUIRED",
        }),
      });
    },
  );
  const rejectedCheckoutResponse = staffPage.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === orderApi &&
      response.request().method() === "PATCH",
  );
  await confirmPayment.click();
  expect((await rejectedCheckoutResponse).status()).toBe(409);
  await expect(checkout.getByRole("alert")).toContainText("班次狀態已變更。");
  await expect(guidance).toBeVisible();
  await expect(openShiftLink).toHaveAttribute("href", "/staff/aming-chicken/cash");
  expect(orderPatches).toBe(1);
  await staffPage.unroute(orderApi);
  const checkoutResponse = staffPage.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === orderApi &&
      response.request().method() === "PATCH",
  );
  await confirmPayment.click();
  expect((await checkoutResponse).status()).toBe(200);
  expect(orderPatches).toBe(2);
  await expect(staffOrder).toBeVisible();
  await expect(staffOrder).toContainText("已付款");
  const finalizeButton = staffOrder.getByRole("button", {
    name: "完成訂單",
    exact: true,
  });
  await expect(finalizeButton).toBeVisible();
  await waitForReactHydration(finalizeButton);
  const finalizeResponse = staffPage.waitForResponse(
    (response) =>
      response.url().includes("/api/stalls/aming-chicken/orders/") &&
      response.request().method() === "PATCH",
  );
  await finalizeButton.click();
  const completedResponse = await finalizeResponse;
  expect(completedResponse.status()).toBe(200);
  expect(completedResponse.request().postDataJSON()).toMatchObject({
    status: "COMPLETED",
    completionIntent: "FINALIZE",
  });
  await expect(staffOrder).toHaveCount(0);
  const completedOrder = await prisma.order.findUniqueOrThrow({
    where: { id: createdOrderId },
    include: { payment: true },
  });
  expect(completedOrder.payment?.cashShiftId).toBe(cashShiftId);

  await staffPage.goto("/staff/aming-chicken/floor");
  await staffPage.getByRole("tab", { name: floorName, exact: true }).click();
  const cleaningTable = staffPage.getByRole("button", {
    name: new RegExp(`${tableLabel}，待清潔`),
  });
  await expect(cleaningTable).toBeVisible({ timeout: 10_000 });
  await waitForReactHydration(cleaningTable);
  await cleaningTable.click();
  const finishCleaning = staffPage.getByRole("button", {
    name: "清潔完成，設為空桌",
  });
  await expect(finishCleaning).toBeVisible();
  await finishCleaning.click();
  await expect(
    staffPage.getByRole("button", { name: new RegExp(`${tableLabel}，空桌`) }),
  ).toBeVisible();

  await page.getByRole("button", { name: "重新整理訂單" }).click();
  await expect(page.getByText("已完成", { exact: true })).toBeVisible();
  await expect(page.getByText("已付款", { exact: true })).toBeVisible();
  await expect(page.getByText("已出餐", { exact: true })).toHaveCount(expectedLineCount);
  await expectNoHorizontalOverflow(page);

  const merchantContext = await browser.newContext({
    locale: "zh-TW",
    timezoneId: "Asia/Taipei",
    viewport: { width: 390, height: 844 },
  });
  const merchantPage = await merchantContext.newPage();
  await login(merchantPage, "owner@stallorder.test");
  await expect(
    merchantPage.getByRole("region", { name: "營運摘要" }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(merchantPage);
  await captureMobileScreenshot(
    merchantPage,
    testInfo,
    "06-merchant-dashboard",
  );
  await verifyCompactViewport(merchantPage, [
    merchantPage.getByRole("region", { name: "營運摘要" }),
  ]);
  await merchantPage.goto(
    `/merchant/reports/overview?organizationId=${organizationId}`,
  );
  await expect(
    merchantPage.getByRole("heading", { name: "銷售趨勢總覽", exact: true }),
  ).toBeVisible();
  await expect(
    merchantPage
      .getByRole("region", { name: "銷售摘要" })
      .getByTestId("sales-summary-dashboard"),
  ).toBeVisible();
  await expectNoHorizontalOverflow(merchantPage);
  await captureMobileScreenshot(
    merchantPage,
    testInfo,
    "07-merchant-sales-report",
  );
  await verifyCompactViewport(merchantPage, [
    merchantPage.getByRole("heading", { name: "銷售趨勢總覽", exact: true }),
    merchantPage
      .getByRole("region", { name: "銷售摘要" })
      .getByTestId("sales-summary-dashboard"),
  ]);

  await merchantContext.close();
  await kitchenContext.close();
  await staffContext.close();
});
