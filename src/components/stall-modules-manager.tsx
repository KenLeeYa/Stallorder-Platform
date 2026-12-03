"use client";

import { useMerchantMessages } from "@/lib/messages/merchant-client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CalendarClock, ChevronRight, Copy, Dices, FileDown, Languages, MapPinned, MessageCircle, Percent, Plus, Printer, QrCode, RotateCw, Save, Search, ShoppingBag, SlidersHorizontal, Trash2, Truck, Utensils, WalletCards, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { CollapsibleSectionSummary } from "@/components/collapsible-section-summary";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { DiningFloorEditor } from "@/components/dining-floor-editor";
import { LocaleFlag } from "@/components/locale-flag";
import { SettingsFeedbackDialog } from "@/components/settings-feedback-dialog";
import { csrfHeaders } from "@/lib/csrf-client";
import { interpolateMessage } from "@/lib/message-catalog";
import {
  DEFAULT_DINING_FLOOR_NAME,
  DINING_TABLE_SHAPES,
  diningTableShapeLabels,
  getDiningFloorTabs,
  getUnsavedDiningTableFloorMoves,
  type DiningTableShape,
} from "@/lib/dining-floor";
import { QR_LOCALES, type QrLocale } from "@/lib/qr-order-i18n";
import { normalizeDisabledModuleSettings } from "@/lib/stall-module-contract";
import { useUnsavedSettings } from "@/lib/unsaved-settings";

const QR_LOCALE_LABELS: Record<QrLocale, string> = {
  "zh-TW": "繁體中文",
  en: "英文",
  ja: "日文",
  ko: "韓文",
  vi: "越南文",
  th: "泰文",
};

export type ModuleState = {
  settings: {
    dineInEnabled: boolean;
    deliveryModuleEnabled: boolean;
    deliveryCustomerNotice: string;
    staffDeliveryEnabled: boolean;
    printModuleEnabled: boolean;
    kdsModuleEnabled: boolean;
    paymentModuleEnabled: boolean;
    discountModuleEnabled: boolean;
    discountApprovalThresholdBps: number;
    takeoutPreorderEnabled: boolean;
    checkoutUpsellEnabled: boolean;
    checkoutUpsellProductIds: string[];
    preorderMinLeadMinutes: number;
    preorderMaxDays: number;
    preorderSlotMinutes: 5 | 15 | 30 | 60 | 120;
    lotteryEnabled: boolean;
    lotteryCampaignName: string;
    lotteryProductIds: string[];
    lotteryDiscountOptionId: string | null;
    lotteryDiscountWinRateBps: number;
    lotteryDiscountChances: Array<{
      discountOptionId: string;
      winRateBps: number;
    }>;
    lotterySpendRewardEnabled: boolean;
    lotterySpendThresholdAmount: number;
    lotteryFestivalRewardEnabled: boolean;
    lotteryFestivalStartsOn: string | null;
    lotteryFestivalEndsOn: string | null;
    lotteryFestivalCampaigns: Array<{
      id: string;
      name: string;
      isEnabled: boolean;
      startsOn: string;
      endsOn: string;
      productIds: string[];
      sortOrder: number;
    }>;
    lotteryBirthdayRewardEnabled: boolean;
    enabledLocales: QrLocale[];
  };
  floors: Array<{
    id: string;
    name: string;
    sortOrder: number;
  }>;
  tables: Array<{
    id: string;
    floorId: string | null;
    code: string;
    label: string;
    isActive: boolean;
    sortOrder: number;
    layoutX: number;
    layoutY: number;
    shape: DiningTableShape;
    rotationDegrees: number;
    qrCode: { token: string; tokenVersion: number } | null;
  }>;
  upsellProducts: Array<{
    id: string;
    name: string;
    price: number;
    isAvailable: boolean;
    isEnabled: boolean;
    isSoldOut: boolean;
    kind: "SINGLE" | "BUNDLE";
    categoryId: string;
    categoryName: string;
    categorySortOrder: number;
    groupId: string | null;
    groupName: string | null;
    groupSortOrder: number;
    translations: Array<{ locale: string; name: string }>;
  }>;
  paymentOptions: Array<{
    id: string;
    code: string;
    name: string;
    kind: "CASH" | "LINE_PAY" | "JKO_PAY" | "CUSTOM";
    isEnabled: boolean;
    sortOrder: number;
  }>;
  discounts: Array<{
    id: string;
    name: string;
    rateBps: number;
    isEnabled: boolean;
    sortOrder: number;
  }>;
};

export type StallModuleView =
  | "all"
  | "dine-in"
  | "dining-tables"
  | "online-ordering"
  | "delivery"
  | "staff-delivery"
  | "printing"
  | "kds"
  | "payments"
  | "discounts"
  | "preorder"
  | "lottery"
  | "languages";

type TableDraft = Omit<ModuleState["tables"][number], "id" | "qrCode" | "layoutX" | "layoutY">;
type FloorDraft = Omit<ModuleState["floors"][number], "id">;
type PaymentDraft = Omit<ModuleState["paymentOptions"][number], "id">;
type DiscountDraft = Omit<ModuleState["discounts"][number], "id">;
type MessageKind = "success" | "error";
type LotteryProductPickerTarget = { kind: "base" } | { kind: "festival"; campaignId: string };

export function buildPublicStorefrontShare(
  appUrl: string,
  stallCode: string,
  translate: ReturnType<typeof useMerchantMessages>["m"] = (key, values) => interpolateMessage(key, values),
) {
  const storefrontUrl = `${appUrl.replace(/\/+$/, "")}/store/${encodeURIComponent(stallCode.trim().toLowerCase())}`;
  return {
    storefrontUrl,
    lineReply: translate("您好，請開啟以下連結，選擇線上 Menu、外帶自取或外送：\n{value0}", { value0: storefrontUrl }),
  };
}

export function StallModulesManager({
  stallId,
  stallCode,
  appUrl,
  initialState,
  view = "all",
}: {
  stallId: string;
  stallCode: string;
  appUrl: string;
  initialState: ModuleState;
  view?: StallModuleView;
}) {
  const { m, label } = useMerchantMessages();
  const [state, setState] = useState(initialState);
  const [savedState, setSavedState] = useState(initialState);
  const initialFloorTabs = getDiningFloorTabs(initialState.floors, initialState.tables);
  const initialNewFloorNumber = Math.max(2, initialState.floors.length + 1);
  const [activeFloorKey, setActiveFloorKey] = useState(initialFloorTabs[0]?.key ?? "");
  const [newFloor, setNewFloor] = useState<FloorDraft>({ name: m("{value0}樓", { value0: initialNewFloorNumber }), sortOrder: initialNewFloorNumber });
  const [newTable, setNewTable] = useState<TableDraft>({
    floorId: initialFloorTabs[0]?.id ?? null,
    code: "",
    label: "",
    isActive: true,
    sortOrder: initialState.tables.length + 1,
    shape: "SQUARE",
    rotationDegrees: 0,
  });
  const [newPayment, setNewPayment] = useState<PaymentDraft>({ code: "", name: "", kind: "CUSTOM", isEnabled: true, sortOrder: initialState.paymentOptions.length + 1 });
  const [pendingPayment, setPendingPayment] = useState<ModuleState["paymentOptions"][number] | null>(null);
  const cancelPaymentDelete = useCallback(() => setPendingPayment(null), []);
  const [newDiscount, setNewDiscount] = useState<DiscountDraft>({ name: "", rateBps: 9000, isEnabled: true, sortOrder: initialState.discounts.length + 1 });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [messageKind, setMessageKind] = useState<MessageKind>("success");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [lotteryProductPicker, setLotteryProductPicker] = useState<{
    target: LotteryProductPickerTarget;
    productIds: string[];
  } | null>(null);
  const [expandedLotteryCampaignIds, setExpandedLotteryCampaignIds] = useState<Set<string>>(
    () => new Set(initialState.settings.lotteryFestivalCampaigns.slice(0, 1).map((campaign) => campaign.id)),
  );
  const managerRef = useRef<HTMLElement>(null);
  const isView = (...views: StallModuleView[]) => view === "all" || views.includes(view);
  const viewTitle = label({
    all: "營運模組與內用桌位",
    "dine-in": "內用點餐",
    "dining-tables": "內用桌位與專屬 QR",
    "online-ordering": "線上點餐與預約",
    delivery: "線上外送",
    "staff-delivery": "店員外送點餐",
    printing: "訂單列印",
    kds: "廚房 KDS",
    payments: "付款方式",
    discounts: "結帳折扣",
    preorder: "外帶預約",
    lottery: "抽抽樂與贈品",
    languages: "QR 點餐語系",
  }[view]);
  const showsModuleControls = !["dining-tables", "languages"].includes(view);
  const { storefrontUrl, lineReply } = buildPublicStorefrontShare(appUrl, stallCode, m);
  const floorTabs = useMemo(() => getDiningFloorTabs(state.floors, state.tables), [state.floors, state.tables]);
  const activeFloor = floorTabs.find((floor) => floor.key === activeFloorKey) ?? floorTabs[0] ?? null;
  const activeFloorRecord = activeFloor?.id ? state.floors.find((floor) => floor.id === activeFloor.id) ?? null : null;
  const activeFloorTables = state.tables.filter((table) => table.floorId === (activeFloor?.id ?? null));
  const unsavedFloorMoves = getUnsavedDiningTableFloorMoves(state.tables, savedState.tables);
  const pendingFloorMoveMessage = unsavedFloorMoves.length > 0
    ? m("請先儲存「{value0}」的樓層變更，再儲存桌位位置。", { value0: unsavedFloorMoves.map((table) => table.label).join("、") })
    : "";
  const lotteryDiscountChances = state.settings.lotteryDiscountChances ?? [];
  const lotteryChanceByDiscountId = new Map(
    lotteryDiscountChances.map((chance) => [chance.discountOptionId, chance]),
  );
  const lotteryChanceTotalBps = lotteryDiscountChances.reduce(
    (total, chance) => total + chance.winRateBps,
    0,
  );
  const lotteryNoDiscountRateBps = Math.max(0, 10_000 - lotteryChanceTotalBps);
  const moduleDirty = JSON.stringify(state) !== JSON.stringify(savedState)
    || Boolean(newTable.code || newTable.label || newPayment.code || newPayment.name || newDiscount.name);
  useUnsavedSettings("stall-modules", moduleDirty);

  async function copyShareText(value: string, label: string) {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("CLIPBOARD_UNAVAILABLE");
      await navigator.clipboard.writeText(value);
      setMessageKind("success");
      setMessage(m("{value0}已複製。", { value0: label }));
    } catch {
      window.prompt(m("請手動複製{value0}", { value0: label }), value);
    }
  }

  async function run(command: Record<string, unknown>, success: string) {
    const scope = commandFieldScope(command);
    setBusy(true);
    setMessage("");
    setFieldErrors((current) => omitScopeErrors(current, scope));
    try {
      const response = await fetch(`/api/merchant/stalls/${stallId}/modules`, {
        method: "PATCH",
        headers: csrfHeaders(),
        body: JSON.stringify(command),
      });
      const payload = await response.json();
      if (!response.ok) {
        const nextFieldErrors = parseFieldErrors(payload.fieldErrors);
        setFieldErrors((current) => ({
          ...omitScopeErrors(current, scope),
          ...Object.fromEntries(Object.entries(nextFieldErrors).map(([field, error]) => [fieldKey(scope, field), error])),
        }));
        setMessage(payload.error ?? label("目前無法更新模組設定。"));
        setMessageKind("error");
        focusFirstInvalidField(managerRef.current, scope, nextFieldErrors);
        return false;
      }
      const nextState = payload.state as ModuleState;
      const mergedState = mergeModuleStateAfterCommand(state, savedState, nextState, command);
      const nextFloorTabs = getDiningFloorTabs(mergedState.floors, mergedState.tables);
      setState(mergedState);
      setSavedState(nextState);
      setActiveFloorKey((current) => (
        nextFloorTabs.some((floor) => floor.key === current) ? current : nextFloorTabs[0]?.key ?? ""
      ));
      setNewTable((current) => {
        const stillAvailable = nextFloorTabs.some((floor) => floor.id === current.floorId);
        return stillAvailable ? current : { ...current, floorId: nextFloorTabs[0]?.id ?? null };
      });
      setMessage(success);
      setMessageKind("success");
      return mergedState;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : label("目前無法更新模組設定。"));
      setMessageKind("error");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function errorFor(scope: string, field: string) {
    return fieldErrors[fieldKey(scope, field)];
  }

  function updateTable(id: string, changes: Partial<ModuleState["tables"][number]>) {
    setState((current) => ({ ...current, tables: current.tables.map((table) => table.id === id ? { ...table, ...changes } : table) }));
  }

  function updateFloor(id: string, changes: Partial<ModuleState["floors"][number]>) {
    setState((current) => ({ ...current, floors: current.floors.map((floor) => floor.id === id ? { ...floor, ...changes } : floor) }));
  }

  function updatePayment(id: string, changes: Partial<ModuleState["paymentOptions"][number]>) {
    setState((current) => ({ ...current, paymentOptions: current.paymentOptions.map((option) => option.id === id ? { ...option, ...changes } : option) }));
  }

  function updateDiscount(id: string, changes: Partial<ModuleState["discounts"][number]>) {
    setState((current) => ({ ...current, discounts: current.discounts.map((discount) => discount.id === id ? { ...discount, ...changes } : discount) }));
  }

  function setLotteryDiscountEnabled(discountOptionId: string, enabled: boolean) {
    setState((current) => {
      const currentChances = current.settings.lotteryDiscountChances ?? [];
      if (!enabled) {
        return {
          ...current,
          settings: {
            ...current.settings,
            lotteryDiscountChances: currentChances.filter(
              (chance) => chance.discountOptionId !== discountOptionId,
            ),
          },
        };
      }
      const remainingBps = Math.max(
        0,
        10_000 - currentChances.reduce((total, chance) => total + chance.winRateBps, 0),
      );
      if (remainingBps === 0 || currentChances.some((chance) => chance.discountOptionId === discountOptionId)) {
        return current;
      }
      return {
        ...current,
        settings: {
          ...current.settings,
          lotteryDiscountChances: [
            ...currentChances,
            { discountOptionId, winRateBps: Math.min(1_000, remainingBps) },
          ],
        },
      };
    });
  }

  function updateLotteryDiscountChance(discountOptionId: string, winRateBps: number) {
    setState((current) => ({
      ...current,
      settings: {
        ...current.settings,
        lotteryDiscountChances: (current.settings.lotteryDiscountChances ?? []).map((chance) => (
          chance.discountOptionId === discountOptionId ? { ...chance, winRateBps } : chance
        )),
      },
    }));
  }

  function openLotteryProductPicker(target: LotteryProductPickerTarget, productIds: string[]) {
    setLotteryProductPicker({ target, productIds: [...productIds] });
  }

  function applyLotteryProductPicker(productIds: string[]) {
    if (!lotteryProductPicker) return;
    const pickerTarget = lotteryProductPicker.target;
    setState((current) => ({
      ...current,
      settings: pickerTarget.kind === "base"
        ? { ...current.settings, lotteryProductIds: productIds }
        : {
            ...current.settings,
            lotteryFestivalCampaigns: current.settings.lotteryFestivalCampaigns.map((campaign) => (
              campaign.id === pickerTarget.campaignId
                ? { ...campaign, productIds }
                : campaign
            )),
          },
    }));
    setLotteryProductPicker(null);
  }

  function addLotteryFestivalCampaign() {
    const campaignNumber = state.settings.lotteryFestivalCampaigns.length + 1;
    const campaignId = crypto.randomUUID();
    const today = new Date().toISOString().slice(0, 10);
    setState((current) => ({
      ...current,
      settings: {
        ...current.settings,
        lotteryFestivalCampaigns: [
          ...current.settings.lotteryFestivalCampaigns,
          {
            id: campaignId,
            name: `${label("節慶活動")} ${campaignNumber}`,
            isEnabled: false,
            startsOn: today,
            endsOn: today,
            productIds: [],
            sortOrder: campaignNumber - 1,
          },
        ],
      },
    }));
    setExpandedLotteryCampaignIds((current) => new Set(current).add(campaignId));
  }

  function updateLotteryFestivalCampaign(
    campaignId: string,
    changes: Partial<ModuleState["settings"]["lotteryFestivalCampaigns"][number]>,
  ) {
    setState((current) => ({
      ...current,
      settings: {
        ...current.settings,
        lotteryFestivalCampaigns: current.settings.lotteryFestivalCampaigns.map((campaign) => (
          campaign.id === campaignId ? { ...campaign, ...changes } : campaign
        )),
      },
    }));
  }

  function removeLotteryFestivalCampaign(campaignId: string) {
    setState((current) => ({
      ...current,
      settings: {
        ...current.settings,
        lotteryFestivalCampaigns: current.settings.lotteryFestivalCampaigns
          .filter((campaign) => campaign.id !== campaignId)
          .map((campaign, sortOrder) => ({ ...campaign, sortOrder })),
      },
    }));
    setExpandedLotteryCampaignIds((current) => {
      const next = new Set(current);
      next.delete(campaignId);
      return next;
    });
  }

  async function saveModules() {
    const settings = normalizeDisabledModuleSettings(state.settings);
    const impacts: string[] = [];
    if (savedState.settings.dineInEnabled && !settings.dineInEnabled) impacts.push("關閉內用後，已列印的桌位 QR 暫時無法點餐；重新開啟可沿用原 QR。");
    if (savedState.settings.takeoutPreorderEnabled && !settings.takeoutPreorderEnabled) impacts.push("關閉外帶預約後，顧客不能再建立預約；既有預約仍需由店員處理，不會自動取消。");
    if (savedState.settings.deliveryModuleEnabled && !settings.deliveryModuleEnabled) impacts.push("關閉顧客外送後，公開菜單不再接受新外送單；既有外送單仍需處理。");
    if (savedState.settings.preorderMaxDays !== settings.preorderMaxDays || savedState.settings.preorderSlotMinutes !== settings.preorderSlotMinutes) impacts.push("預約範圍或間隔變更會套用於新預約與時間提案；已成立訂單不會自動改期，請另行確認。");
    if (impacts.length && !window.confirm(impacts.join("\n\n") + "\n\n確定儲存這些變更？")) return;
    const firstLotteryDiscount = settings.lotteryDiscountChances?.[0] ?? null;
    const firstEnabledFestival = settings.lotteryFestivalCampaigns.find((campaign) => campaign.isEnabled) ?? null;
    await run({
      operation: "UPDATE_MODULES",
      view,
      dineInEnabled: settings.dineInEnabled,
      deliveryModuleEnabled: settings.deliveryModuleEnabled,
      deliveryCustomerNotice: settings.deliveryCustomerNotice,
      staffDeliveryEnabled: settings.staffDeliveryEnabled,
      printModuleEnabled: settings.printModuleEnabled,
      kdsModuleEnabled: settings.kdsModuleEnabled,
      paymentModuleEnabled: settings.paymentModuleEnabled,
      discountModuleEnabled: settings.discountModuleEnabled,
      discountApprovalThresholdBps: settings.discountApprovalThresholdBps,
      takeoutPreorderEnabled: settings.takeoutPreorderEnabled,
      checkoutUpsellEnabled: settings.checkoutUpsellEnabled,
      checkoutUpsellProductIds: settings.checkoutUpsellProductIds,
      preorderMinLeadMinutes: settings.preorderMinLeadMinutes,
      preorderMaxDays: settings.preorderMaxDays,
      preorderSlotMinutes: settings.preorderSlotMinutes,
      lotteryEnabled: settings.lotteryEnabled,
      lotteryCampaignName: settings.lotteryCampaignName,
      lotteryProductIds: settings.lotteryProductIds,
      lotteryDiscountOptionId: firstLotteryDiscount?.discountOptionId ?? null,
      lotteryDiscountWinRateBps: firstLotteryDiscount?.winRateBps ?? 0,
      lotteryDiscountChances: settings.lotteryDiscountChances ?? [],
      lotterySpendRewardEnabled: settings.lotterySpendRewardEnabled,
      lotterySpendThresholdAmount: settings.lotterySpendThresholdAmount,
      lotteryFestivalRewardEnabled: Boolean(firstEnabledFestival),
      lotteryFestivalStartsOn: firstEnabledFestival?.startsOn ?? null,
      lotteryFestivalEndsOn: firstEnabledFestival?.endsOn ?? null,
      lotteryFestivalCampaigns: settings.lotteryFestivalCampaigns,
      lotteryBirthdayRewardEnabled: false,
    }, label("模組開關已儲存。"));
  }

  async function saveLocales() {
    await run(
      { operation: "UPDATE_LOCALES", enabledLocales: state.settings.enabledLocales },
      label("QR 點餐語系已儲存。"),
    );
  }

  async function saveTableLayout() {
    if (!activeFloor || activeFloorTables.length === 0) return;
    if (pendingFloorMoveMessage) {
      setMessage(pendingFloorMoveMessage);
      setMessageKind("error");
      return;
    }
    await run({
      operation: "UPDATE_TABLE_LAYOUT",
      floorId: activeFloor.id,
      tables: activeFloorTables.map((table) => ({
        tableId: table.id,
        layoutX: table.layoutX,
        layoutY: table.layoutY,
      })),
    }, label("桌位平面配置已儲存。"));
  }

  function updateLocale(locale: QrLocale, enabled: boolean) {
    if (locale === "zh-TW") return;
    setState((current) => ({
      ...current,
      settings: {
        ...current.settings,
        enabledLocales: enabled
          ? QR_LOCALES.filter((candidate) => (
            candidate === locale || current.settings.enabledLocales.includes(candidate)
          ))
          : current.settings.enabledLocales.filter((candidate) => candidate !== locale),
      },
    }));
  }

  return (
    <section ref={managerRef} className="mt-8" aria-label={viewTitle}>
      <div
        id="stall-module-section-overview"
        data-module-section="overview"
        data-settings-section
        data-settings-scope="stall-modules"
        data-settings-search={label("營運模組 內用桌位 外送 LINE 專屬 QR 點餐語系 訂單列印 付款方式 結帳折扣 結帳前加點推薦 桌位平面配置")}
        className="border-y border-stone-200 data-[dirty=true]:border-l-2 data-[dirty=true]:border-l-amber-500"
      >
        <CollapsibleSectionSummary
          icon={SlidersHorizontal}
          title={viewTitle}
          description={moduleDirty ? label("有尚未儲存的變更") : label("模組關閉後保留既有資料與歷史對帳，不會刪除紀錄。")}
        />
        <div className="pb-7">

      {showsModuleControls ? <div data-module-switch-grid className="mt-5 grid gap-3 sm:grid-cols-2">
        {isView("dine-in") ? <ModuleSwitch label={label("內用點餐")} icon={<Utensils className="h-4 w-4" />} checked={state.settings.dineInEnabled} onChange={(dineInEnabled) => setState((current) => ({ ...current, settings: { ...current.settings, dineInEnabled } }))} /> : null}
        {isView("delivery", "online-ordering") ? <ModuleSwitch label={label("線上外送")} icon={<Truck className="h-4 w-4" />} checked={state.settings.deliveryModuleEnabled} onChange={(deliveryModuleEnabled) => setState((current) => ({ ...current, settings: { ...current.settings, deliveryModuleEnabled } }))} /> : null}
        {isView("staff-delivery") ? <ModuleSwitch label={label("店員外送點餐")} icon={<Truck className="h-4 w-4" />} checked={state.settings.staffDeliveryEnabled} onChange={(staffDeliveryEnabled) => setState((current) => ({ ...current, settings: { ...current.settings, staffDeliveryEnabled } }))} /> : null}
        {isView("printing") ? <ModuleSwitch label={label("訂單列印")} icon={<Printer className="h-4 w-4" />} checked={state.settings.printModuleEnabled} onChange={(printModuleEnabled) => setState((current) => ({ ...current, settings: { ...current.settings, printModuleEnabled } }))} /> : null}
        {isView("kds") ? <ModuleSwitch label={label("廚房 KDS")} icon={<SlidersHorizontal className="h-4 w-4" />} checked={state.settings.kdsModuleEnabled} onChange={(kdsModuleEnabled) => setState((current) => ({ ...current, settings: { ...current.settings, kdsModuleEnabled } }))} /> : null}
        {isView("payments") ? <ModuleSwitch label={label("多元付款")} icon={<WalletCards className="h-4 w-4" />} checked={state.settings.paymentModuleEnabled} onChange={(paymentModuleEnabled) => setState((current) => ({ ...current, settings: { ...current.settings, paymentModuleEnabled } }))} /> : null}
        {isView("discounts") ? <ModuleSwitch label={label("結帳折扣")} icon={<Percent className="h-4 w-4" />} checked={state.settings.discountModuleEnabled} onChange={(discountModuleEnabled) => setState((current) => ({ ...current, settings: { ...current.settings, discountModuleEnabled } }))} /> : null}
        {isView("preorder", "online-ordering") ? <ModuleSwitch label={label("外帶自取（需選時段）")} icon={<CalendarClock className="h-4 w-4" />} checked={state.settings.takeoutPreorderEnabled} onChange={(takeoutPreorderEnabled) => setState((current) => ({ ...current, settings: normalizeDisabledModuleSettings({ ...current.settings, takeoutPreorderEnabled }) }))} /> : null}
        {isView("online-ordering") ? <ModuleSwitch label={label("結帳前加點推薦")} icon={<ShoppingBag className="h-4 w-4" />} checked={state.settings.checkoutUpsellEnabled} onChange={(checkoutUpsellEnabled) => setState((current) => ({ ...current, settings: normalizeDisabledModuleSettings({ ...current.settings, checkoutUpsellEnabled }) }))} /> : null}
        {isView("lottery") ? <ModuleSwitch label={label("抽抽樂推薦")} icon={<Dices className="h-4 w-4" />} checked={state.settings.lotteryEnabled} onChange={(lotteryEnabled) => setState((current) => ({ ...current, settings: normalizeDisabledModuleSettings({ ...current.settings, lotteryEnabled }) }))} /> : null}
      </div> : null}
      {isView("delivery", "online-ordering") && state.settings.deliveryModuleEnabled ? (
        <div className="mt-4 rounded-lg border border-sky-200 bg-sky-50 p-4">
          <label className="block text-sm font-semibold text-sky-950">
            {label("顧客進入外送時的提醒")}
            <textarea
              value={state.settings.deliveryCustomerNotice}
              maxLength={500}
              rows={4}
              placeholder={label("例如：僅配送 3 公里內；大量餐點請提前一天預訂。")}
              onChange={(event) => setState((current) => ({
                ...current,
                settings: {
                  ...current.settings,
                  deliveryCustomerNotice: event.target.value,
                },
              }))}
              className="mt-2 w-full rounded-md border border-sky-300 bg-white p-3 text-sm font-normal text-stone-900"
            />
          </label>
          <div className="mt-1 flex items-start justify-between gap-3 text-xs text-sky-800">
            <p>{label("有填寫時，顧客進入外送點餐會先看到置中提醒視窗。")}</p>
            <span className="shrink-0">{state.settings.deliveryCustomerNotice.length}/500</span>
          </div>
        </div>
      ) : null}
      {isView("preorder", "online-ordering") && state.settings.takeoutPreorderEnabled ? <div className="mt-4 grid gap-3 rounded-lg border border-stone-200 p-4 sm:grid-cols-3">
        <NumberInput label={label("最少提前（分鐘）")} value={state.settings.preorderMinLeadMinutes} fieldKey={fieldKey("modules", "preorderMinLeadMinutes")} error={errorFor("modules", "preorderMinLeadMinutes")} min={5} max={1440} onChange={(preorderMinLeadMinutes) => setState((current) => ({ ...current, settings: { ...current.settings, preorderMinLeadMinutes } }))} />
        <NumberInput label={label("最多預約天數")} value={state.settings.preorderMaxDays} fieldKey={fieldKey("modules", "preorderMaxDays")} error={errorFor("modules", "preorderMaxDays")} min={1} max={30} onChange={(preorderMaxDays) => setState((current) => ({ ...current, settings: { ...current.settings, preorderMaxDays } }))} />
        <label className="text-xs font-medium text-stone-600">{label("時段間隔")}<select {...validationAttributes(fieldKey("modules", "preorderSlotMinutes"), errorFor("modules", "preorderSlotMinutes"))} value={state.settings.preorderSlotMinutes} onChange={(event) => setState((current) => ({ ...current, settings: { ...current.settings, preorderSlotMinutes: Number(event.target.value) as 5 | 15 | 30 | 60 | 120 } }))} className={`${inputClass(errorFor("modules", "preorderSlotMinutes"))} bg-white`}><option value={5}>{label("5 分鐘")}</option><option value={15}>{label("15 分鐘")}</option><option value={30}>{label("30 分鐘")}</option><option value={60}>{label("60 分鐘")}</option><option value={120}>{label("120 分鐘")}</option></select><FieldError fieldKey={fieldKey("modules", "preorderSlotMinutes")} error={errorFor("modules", "preorderSlotMinutes")} /></label>
        <p className="text-xs text-stone-500 sm:col-span-3">{label("從今天起至第 N 天，包含最後一天。例如 9/1 設 7 天，可預約到 9/8；特殊營業時間與店休優先，暫停接單與售罄仍會阻擋預約。")}</p>
      </div> : null}
      {isView("online-ordering") && state.settings.checkoutUpsellEnabled ? (
        <div className="mt-4 rounded-lg border border-teal-200 bg-teal-50/60 p-4 text-sm text-teal-950">
          <p className="font-semibold">{label("請到攤位商品設定選擇推薦商品。")}</p>
          <p className="mt-1 text-xs leading-5 text-teal-800">{label("顧客準備結帳時只提醒一次；已加入或暫停供應的商品不會重複顯示。")}</p>
          <p className="mt-2 text-xs font-semibold">{label("已設定推薦商品")} {state.settings.checkoutUpsellProductIds.length}/6</p>
        </div>
      ) : null}
      {isView("lottery") && state.settings.lotteryEnabled ? <fieldset className="mt-4 rounded-lg border border-violet-200 bg-violet-50/60 p-4">
        <legend className="px-1 text-sm font-semibold text-violet-950">{label("免費餐點抽獎資格")}</legend>
        <p className="text-xs leading-5 text-violet-800">{label("符合資格後，顧客送出訂單前會看到抽獎視窗；抽中的免費商品由伺服器以 0 元贈品加入同一張訂單。")}</p>
        <div className="mt-3 max-w-xl">
          <TextInput
            label={label("活動名稱")}
            value={state.settings.lotteryCampaignName}
            fieldKey={fieldKey("modules", "lotteryCampaignName")}
            error={errorFor("modules", "lotteryCampaignName")}
            maxLength={80}
            onChange={(lotteryCampaignName) => setState((current) => ({
              ...current,
              settings: { ...current.settings, lotteryCampaignName },
            }))}
          />
          <p className="mt-1 text-xs text-violet-800">{label("顧客會在點餐頁與抽獎視窗看到此名稱。")}</p>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-md border border-violet-200 bg-white p-3">
            <ModuleSwitch label={label("滿額免費抽獎")} checked={state.settings.lotterySpendRewardEnabled} onChange={(lotterySpendRewardEnabled) => setState((current) => ({ ...current, settings: { ...current.settings, lotterySpendRewardEnabled } }))} />
            <p className="mt-2 text-xs text-stone-500">{label("以送出時的伺服器實際商品金額判定。")}</p>
          </div>
          <NumberInput label={label("滿額門檻")} value={state.settings.lotterySpendThresholdAmount} fieldKey={fieldKey("modules", "lotterySpendThresholdAmount")} error={errorFor("modules", "lotterySpendThresholdAmount")} min={1} max={10_000_000} onChange={(lotterySpendThresholdAmount) => setState((current) => ({ ...current, settings: { ...current.settings, lotterySpendThresholdAmount } }))} />
          <div className="rounded-md border border-violet-200 bg-white p-3 text-sm text-violet-950 sm:col-span-2">
            <span className="font-semibold">{label("節慶限定活動")}</span>
            <p className="mt-1 text-xs leading-5 text-stone-500">{label("可在下方新增多個自訂活動；每個活動可分別設定日期與可抽商品。")}</p>
          </div>
          <div className="rounded-md border border-stone-200 bg-white p-3 text-sm text-stone-500 sm:col-span-2">
            <span className="font-semibold text-stone-700">{label("壽星抽獎")}</span>
            <p className="mt-1 text-xs leading-5">{label("需先串接會員生日與電話驗證，避免顧客自行填寫生日重複領取；驗證完成前不開放。")}</p>
          </div>
        </div>
      </fieldset> : null}
      {isView("lottery") && state.settings.lotteryEnabled ? <fieldset className="mt-4 rounded-lg border border-violet-200 p-4">
        <legend className="px-1 text-sm font-semibold text-stone-800">{label("可抽中的商品")}</legend>
        <p className="text-xs leading-5 text-stone-500">{label("這是滿額抽獎與一般推薦共用的商品池；停用或售完商品會暫停抽選。")}</p>
        <div
          {...validationAttributes(fieldKey("modules", "lotteryProductIds"), errorFor("modules", "lotteryProductIds"))}
          tabIndex={-1}
          className="mt-3"
        >
          <button
            type="button"
            data-testid="open-lottery-product-picker"
            onClick={() => openLotteryProductPicker({ kind: "base" }, state.settings.lotteryProductIds)}
            className="flex min-h-20 w-full items-center justify-between gap-4 rounded-xl border-2 border-violet-300 bg-white px-4 text-left"
          >
            <span>
              <span className="block text-sm font-semibold text-violet-950">{label("依分類與商品群組選擇")}</span>
              <span className="mt-1 block text-xs text-stone-500">{label("開啟階層式選單，不在設定頁一次列出所有商品。")}</span>
            </span>
            <span className="shrink-0 rounded-full bg-violet-700 px-3 py-1 text-xs font-semibold text-white">{label("已選")} {state.settings.lotteryProductIds.length}/100</span>
          </button>
        </div>
        <FieldError fieldKey={fieldKey("modules", "lotteryProductIds")} error={errorFor("modules", "lotteryProductIds")} />
      </fieldset> : null}
      {isView("lottery") && state.settings.lotteryEnabled ? <fieldset
        {...validationAttributes(fieldKey("modules", "lotteryFestivalCampaigns"), errorFor("modules", "lotteryFestivalCampaigns"))}
        tabIndex={-1}
        className="mt-4 rounded-lg border border-violet-200 p-4"
      >
        <legend className="px-1 text-sm font-semibold text-stone-800">{label("節慶限定活動")}</legend>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="max-w-2xl text-xs leading-5 text-stone-500">{label("可建立多個具名稱、日期與獨立商品池的活動。為避免同一天套用錯誤活動，已啟用的日期區間不可重疊。")}</p>
          <button
            type="button"
            disabled={state.settings.lotteryFestivalCampaigns.length >= 20}
            onClick={addLotteryFestivalCampaign}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-semibold text-white disabled:opacity-40"
          ><Plus className="h-4 w-4" />{label("新增節慶活動")}</button>
        </div>
        <div className="mt-4 grid gap-4">
          {state.settings.lotteryFestivalCampaigns.map((campaign) => (
             <details
               key={campaign.id}
               data-testid="lottery-festival-campaign"
               className="group rounded-xl border border-stone-200 bg-white"
              open={expandedLotteryCampaignIds.has(campaign.id)}
              onToggle={(event) => {
                const isOpen = event.currentTarget.open;
                setExpandedLotteryCampaignIds((current) => {
                  if (current.has(campaign.id) === isOpen) return current;
                  const next = new Set(current);
                  if (isOpen) next.add(campaign.id);
                  else next.delete(campaign.id);
                  return next;
                });
              }}
            >
              <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-4 [&::-webkit-details-marker]:hidden">
                <ChevronRight className="h-5 w-5 shrink-0 transition-transform group-open:rotate-90" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-stone-900">{campaign.name || label("未命名活動")}</span>
                  <span className="mt-1 block text-xs text-stone-500">{campaign.startsOn} ～ {campaign.endsOn} · {label("已選")} {campaign.productIds.length}</span>
                </span>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${campaign.isEnabled ? "bg-emerald-100 text-emerald-800" : "bg-stone-200 text-stone-600"}`}>{campaign.isEnabled ? label("啟用") : label("停用")}</span>
              </summary>
              <div className="grid gap-3 border-t border-stone-200 p-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <TextInput label={label("活動名稱")} value={campaign.name} maxLength={80} onChange={(name) => updateLotteryFestivalCampaign(campaign.id, { name })} />
                </div>
                <DateInput label={label("活動開始日期")} value={campaign.startsOn} onChange={(startsOn) => updateLotteryFestivalCampaign(campaign.id, { startsOn })} />
                <DateInput label={label("活動結束日期")} value={campaign.endsOn} onChange={(endsOn) => updateLotteryFestivalCampaign(campaign.id, { endsOn })} />
                <div className="sm:col-span-2">
                  <ModuleSwitch label={label("啟用此節慶活動")} checked={campaign.isEnabled} onChange={(isEnabled) => updateLotteryFestivalCampaign(campaign.id, { isEnabled })} />
                </div>
                <button
                  type="button"
                  onClick={() => openLotteryProductPicker({ kind: "festival", campaignId: campaign.id }, campaign.productIds)}
                  className="flex min-h-16 items-center justify-between rounded-xl border-2 border-violet-300 px-4 text-left text-sm font-semibold text-violet-950 sm:col-span-2"
                >
                  <span>{label("選擇此活動可抽商品")}</span>
                  <span className="rounded-full bg-violet-100 px-3 py-1 text-xs">{label("已選")} {campaign.productIds.length}/100</span>
                </button>
                <button type="button" onClick={() => removeLotteryFestivalCampaign(campaign.id)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-red-300 px-4 text-sm font-semibold text-red-700 sm:col-span-2"><Trash2 className="h-4 w-4" />{label("移除此活動")}</button>
              </div>
            </details>
          ))}
          {state.settings.lotteryFestivalCampaigns.length === 0 ? <p className="rounded-xl border border-dashed border-stone-300 p-4 text-sm text-stone-600">{label("尚未新增節慶活動。一般滿額抽獎仍可使用上方共用商品池。")}</p> : null}
        </div>
        <FieldError fieldKey={fieldKey("modules", "lotteryFestivalCampaigns")} error={errorFor("modules", "lotteryFestivalCampaigns")} />
      </fieldset> : null}
      {isView("lottery") && state.settings.lotteryEnabled ? <fieldset className="mt-4 rounded-lg border border-stone-200 p-4">
        <legend className="px-1 text-sm font-semibold text-stone-800">{label("抽抽樂折扣獎項")}</legend>
        <p className="text-xs leading-5 text-stone-500">{label("商品推薦依近 30 天已完成訂單的熱銷排行加權，並保留探索其他可抽商品的機會；折扣獎項會依下方設定的機率獨立抽取。")}</p>
        <div
          {...validationAttributes(fieldKey("modules", "lotteryDiscountChances"), errorFor("modules", "lotteryDiscountChances"))}
          tabIndex={-1}
          className="mt-3 divide-y divide-stone-200 rounded-md border border-stone-200"
        >
          {state.discounts.filter((discount) => discount.isEnabled).map((discount) => {
            const chance = lotteryChanceByDiscountId.get(discount.id);
            const checkboxId = `lottery-discount-${discount.id}`;
            return <div key={discount.id} data-testid={`lottery-discount-row-${discount.id}`} className="grid gap-3 p-3 sm:grid-cols-[minmax(0,1fr)_140px] sm:items-center">
              <label htmlFor={checkboxId} className="flex min-h-11 items-center gap-3 text-sm font-semibold text-stone-800">
                <input
                  id={checkboxId}
                  type="checkbox"
                  aria-label={m("{value0}，付款比例 {value1}", { value0: discount.name, value1: formatPercentage(discount.rateBps) })}
                  checked={Boolean(chance)}
                  disabled={!chance && lotteryNoDiscountRateBps === 0}
                  onChange={(event) => setLotteryDiscountEnabled(discount.id, event.target.checked)}
                  className="h-5 w-5 shrink-0"
                />
                <span className="min-w-0"><span className="block truncate">{discount.name}</span><span className="block text-xs font-normal text-stone-500">{label("付款比例")} {formatPercentage(discount.rateBps)}</span></span>
              </label>
              <label className="text-xs font-medium text-stone-600">{label("中獎率（%）")}
                <input
                  type="number"
                  aria-label={m("{value0} 中獎率（%）", { value0: discount.name })}
                  data-testid={`lottery-discount-rate-${discount.id}`}
                  min={0.01}
                  max={100}
                  step={0.01}
                  disabled={!chance}
                  value={chance ? chance.winRateBps / 100 : 0}
                  onChange={(event) => updateLotteryDiscountChance(
                    discount.id,
                    Math.round(Number(event.target.value) * 100),
                  )}
                  className={`mt-1 h-11 w-full rounded-md border px-2 text-sm disabled:bg-stone-100 disabled:text-stone-400 ${errorFor("modules", "lotteryDiscountChances") ? "border-red-500 bg-red-50" : "border-stone-300"}`}
                />
              </label>
            </div>;
          })}
          {state.discounts.every((discount) => !discount.isEnabled) ? <p className="p-3 text-sm text-amber-800">{label("請先在下方「結帳折扣」新增並啟用折扣；也可以維持只推薦商品、不發折扣。")}</p> : null}
        </div>
        <FieldError fieldKey={fieldKey("modules", "lotteryDiscountChances")} error={errorFor("modules", "lotteryDiscountChances")} />
        <div className={`mt-3 flex flex-wrap justify-between gap-2 rounded-md px-3 py-2 text-sm font-semibold ${lotteryChanceTotalBps > 10_000 ? "bg-red-50 text-red-800" : "bg-teal-50 text-teal-900"}`}>
          <span>{label("折扣中獎率合計")} {formatPercentage(lotteryChanceTotalBps)}</span>
          <span>{label("未中獎／只推薦")} {formatPercentage(lotteryNoDiscountRateBps)}</span>
        </div>
        <p className="mt-3 text-xs text-stone-500">{label("每台裝置每天一次；商品與折扣由伺服器抽取，下單時一次性兌換且不可與其他折扣疊加。")}</p>
      </fieldset> : null}
      {isView("discounts") && state.settings.discountModuleEnabled ? <label className="mt-4 block max-w-xs text-xs font-semibold text-stone-600">{label("超過此折扣需經理核准（%）")}<input {...validationAttributes(fieldKey("modules", "discountApprovalThresholdBps"), errorFor("modules", "discountApprovalThresholdBps"))} type="number" min={0} max={100} step={1} value={(10_000 - state.settings.discountApprovalThresholdBps) / 100} onChange={(event) => { const percent = Math.max(0, Math.min(100, Number(event.target.value) || 0)); setState((current) => ({ ...current, settings: { ...current.settings, discountApprovalThresholdBps: 10_000 - percent * 100 } })); }} className={inputClass(errorFor("modules", "discountApprovalThresholdBps"))} /><FieldError fieldKey={fieldKey("modules", "discountApprovalThresholdBps")} error={errorFor("modules", "discountApprovalThresholdBps")} /><span className="mt-1 block font-normal text-stone-500">{label("例如設定 20%，折扣超過 20%（低於 8 折）時需要經理驗證。")}</span></label> : null}
      {showsModuleControls ? <button type="button" disabled={busy} onClick={() => void saveModules()} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-md bg-stone-900 px-4 text-sm font-semibold text-white disabled:opacity-50"><Save className="h-4 w-4" />{label("儲存設定")}</button> : null}

      <section
        id="stall-module-section-delivery"
        data-module-section="delivery"
        className={`${isView("delivery", "preorder", "online-ordering") ? "" : "hidden "}mt-8 border-y border-stone-200`}
      >
        <CollapsibleSectionSummary
          icon={Truck}
          title={view === "delivery"
            ? `${label("線上外送")} · LINE`
            : view === "preorder"
              ? `${label("外帶預約")} · LINE`
              : view === "online-ordering"
                ? label("外帶自取、外送與共用連結")
                : label("外帶、外送與 LINE 連結")}
          description={label("分享連結才會讓顧客選擇取餐或送達時間；現場 QR 維持即時點餐。")}
          level={3}
        />
        <div className="pb-6">
          {view !== "delivery" && !state.settings.takeoutPreorderEnabled ? <p className="mb-3 text-sm text-amber-800">{label("請先開啟並儲存「外帶自取」模組，顧客才能選擇外帶自取。")}</p> : null}
          {view !== "preorder" && !state.settings.deliveryModuleEnabled ? <p className="mb-3 text-sm text-amber-800">{label("請先開啟並儲存「線上外送」模組，顧客才能選擇外送。")}</p> : null}
          <label className="block text-xs font-semibold text-stone-600">{label("顧客公開點餐網址")}<div className="mt-1 flex gap-2"><input type="text" readOnly value={storefrontUrl} className="h-11 min-w-0 flex-1 rounded-md border border-stone-300 bg-stone-50 px-3 text-sm" /><button type="button" title={label("複製公開點餐網址")} onClick={() => void copyShareText(storefrontUrl, label("公開點餐網址"))} className="grid h-11 w-11 shrink-0 place-items-center rounded-md border border-stone-300"><Copy className="h-4 w-4" /></button></div></label>
          <label className="mt-4 block text-xs font-semibold text-stone-600">{label("LINE 自動回覆內容")}<textarea readOnly value={lineReply} className="mt-1 min-h-24 w-full rounded-md border border-stone-300 bg-stone-50 px-3 py-2 text-sm" /></label>
          <button type="button" onClick={() => void copyShareText(lineReply, label("LINE 回覆內容"))} className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-md border border-stone-300 px-3 text-sm font-semibold"><MessageCircle className="h-4 w-4" />{label("複製 LINE 回覆內容")}</button>
        </div>
      </section>

      <section
        id="stall-module-section-locales"
        data-module-section="locales"
        aria-label={label("QR 點餐語系")}
        className={`${isView("languages") ? "" : "hidden "}mt-8 border-y border-stone-200`}
      >
        <CollapsibleSectionSummary icon={Languages} title={label("QR 點餐語系")} level={3} />
        <div className="pb-6">
          <p className="mb-3 text-sm text-stone-600">{label("只向顧客提供已開啟的語系；瀏覽器語言若已關閉，會自動改用繁體中文。")}</p>
          <div data-locale-switch-grid className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {QR_LOCALES.map((locale) => (
              <ModuleSwitch
                key={locale}
                icon={<LocaleFlag locale={locale} />}
                label={`${label(QR_LOCALE_LABELS[locale])}${locale === "zh-TW" ? label("（預設）") : ""}`}
                checked={state.settings.enabledLocales.includes(locale)}
                disabled={locale === "zh-TW"}
                onChange={(enabled) => updateLocale(locale, enabled)}
              />
            ))}
          </div>
          <button type="button" disabled={busy} onClick={() => void saveLocales()} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-md bg-stone-900 px-4 text-sm font-semibold text-white disabled:opacity-50"><Save className="h-4 w-4" />{label("儲存語系設定")}</button>
        </div>
      </section>

      <section
        id="stall-module-section-tables"
        data-module-section="tables"
        className={`${isView("dining-tables") ? "" : "hidden "}border-b border-stone-200`}
      >
        <CollapsibleSectionSummary icon={QrCode} title={label("內用桌位與專屬 QR")} level={3} />
          {!savedState.settings.dineInEnabled ? <p role="alert" className="my-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">內用點餐尚未開啟，桌位 QR 暫時無法使用。可先列印，啟用內用後沿用原 QR，無須輪替或重新列印。</p> : null}
        <div className="pb-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-teal-200 bg-teal-50 p-4">
            <div><p className="text-sm font-semibold text-teal-950">{label("桌位 QR 印刷版")}</p><p className="mt-1 text-xs text-teal-800">{label("A4 會自動排列裁切間距，每張最多 6 個桌位。")}</p></div>
            {state.tables.some((table) => table.isActive && table.qrCode) ? (
              <Link href={`/merchant/stalls/${stallId}/qr-print?target=tables&paper=A4`} className="inline-flex min-h-11 items-center gap-2 rounded-md bg-teal-800 px-4 text-sm font-semibold text-white">
                <FileDown className="h-4 w-4" />{label("A4 一鍵列印全部")}
              </Link>
            ) : <span className="text-xs font-semibold text-stone-500">{label("建立並啟用桌位後即可列印。")}</span>}
          </div>
          <div className="mb-5 border-b border-stone-200 pb-5">
            <div role="tablist" aria-label={label("樓層")} className="flex gap-2 overflow-x-auto pb-2">
              {floorTabs.map((floor) => (
                <button
                  key={floor.key}
                  type="button"
                  role="tab"
                  aria-selected={floor.key === activeFloor?.key}
                  onClick={() => {
                    setActiveFloorKey(floor.key);
                    setNewTable((current) => ({ ...current, floorId: floor.id }));
                  }}
                  className={`min-h-10 shrink-0 rounded-md border px-4 text-sm font-semibold ${floor.key === activeFloor?.key ? "border-teal-700 bg-teal-50 text-teal-900" : "border-stone-300 bg-white text-stone-700"}`}
                >
                  {floor.name}
                </button>
              ))}
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_90px_auto] sm:items-end">
              <TextInput label={label("新增樓層名稱")} value={newFloor.name} fieldKey={fieldKey("new-floor", "name")} error={errorFor("new-floor", "name")} maxLength={40} onChange={(name) => setNewFloor({ ...newFloor, name })} />
              <NumberInput label={label("排序")} value={newFloor.sortOrder} fieldKey={fieldKey("new-floor", "sortOrder")} error={errorFor("new-floor", "sortOrder")} onChange={(sortOrder) => setNewFloor({ ...newFloor, sortOrder })} />
              <button type="button" data-testid="create-dining-floor" disabled={busy} onClick={async () => {
                const createdName = newFloor.name.trim();
                const nextState = await run({ operation: "CREATE_FLOOR", ...newFloor }, label("樓層已新增。"));
                if (nextState) {
                  const createdFloor = nextState.floors.find((floor) => floor.name === createdName);
                  if (createdFloor) {
                    setActiveFloorKey(createdFloor.id);
                    setNewTable((current) => ({ ...current, floorId: createdFloor.id }));
                  }
                  setNewFloor({ name: m("{value0}樓", { value0: nextState.floors.length + 1 }), sortOrder: nextState.floors.length + 1 });
                }
              }} className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-stone-300 px-3 text-sm font-semibold disabled:opacity-40"><Plus className="h-4 w-4" />{label("新增樓層")}</button>
            </div>
            {activeFloorRecord ? (
              <div className="mt-3 grid gap-2 rounded-md bg-stone-50 p-3 sm:grid-cols-[1fr_90px_auto] sm:items-end">
                <TextInput label={label("目前樓層名稱")} value={activeFloorRecord.name} fieldKey={fieldKey(`floor-${activeFloorRecord.id}`, "name")} error={errorFor(`floor-${activeFloorRecord.id}`, "name")} maxLength={40} onChange={(name) => updateFloor(activeFloorRecord.id, { name })} />
                <NumberInput label={label("排序")} value={activeFloorRecord.sortOrder} fieldKey={fieldKey(`floor-${activeFloorRecord.id}`, "sortOrder")} error={errorFor(`floor-${activeFloorRecord.id}`, "sortOrder")} onChange={(sortOrder) => updateFloor(activeFloorRecord.id, { sortOrder })} />
                <div className="flex gap-2">
                  <button type="button" title={m("儲存 {value0}", { value0: activeFloorRecord.name })} disabled={busy} onClick={() => void run({ operation: "UPDATE_FLOOR", floorId: activeFloorRecord.id, name: activeFloorRecord.name, sortOrder: activeFloorRecord.sortOrder }, label("樓層已儲存。"))} className="grid h-10 w-10 place-items-center rounded-md bg-stone-900 text-white"><Save className="h-4 w-4" /></button>
                  <button type="button" title={m("刪除 {value0}", { value0: activeFloorRecord.name })} disabled={busy} onClick={() => { if (window.confirm(m("確定刪除 {value0}？樓層必須沒有桌位。", { value0: activeFloorRecord.name }))) void run({ operation: "DELETE_FLOOR", floorId: activeFloorRecord.id }, label("樓層已刪除。")); }} className="grid h-10 w-10 place-items-center rounded-md border border-red-300 text-red-700"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            ) : <p className="mt-3 text-xs text-stone-500">{label("目前顯示相容舊資料的虛擬")} {DEFAULT_DINING_FLOOR_NAME}{label("；首次新增桌位或儲存位置時會自動建立樓層。")}</p>}
          </div>
          <section
            id="stall-module-section-floor"
            data-module-section="floor"
            className="mb-6 border-b border-stone-200"
          >
            <CollapsibleSectionSummary icon={MapPinned} title={label("桌位平面配置")} description={label("此位置會同步到員工手機的桌位看板。")} level={4} />
            <div className="pb-6">
            <DiningFloorEditor
              tables={activeFloorTables}
              disabled={busy}
              onMove={(tableId, position) => updateTable(tableId, position)}
            />
            <button type="button" disabled={busy || activeFloorTables.length === 0 || Boolean(pendingFloorMoveMessage)} title={pendingFloorMoveMessage || undefined} onClick={() => void saveTableLayout()} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-md bg-stone-900 px-4 text-sm font-semibold text-white disabled:opacity-50"><Save className="h-4 w-4" />{label("儲存桌位位置")}</button>
            <FieldError fieldKey={fieldKey("table-layout", "tables")} error={pendingFloorMoveMessage || errorFor("table-layout", "tables")} />
            </div>
          </section>
          <div className="grid gap-2 border-b border-stone-200 pb-4 sm:grid-cols-2 lg:grid-cols-[120px_1fr_120px_120px_90px_auto]">
            <TextInput label={label("桌位代碼")} value={newTable.code} fieldKey={fieldKey("new-table", "code")} error={errorFor("new-table", "code")} maxLength={20} pattern="[A-Za-z0-9-]+" onChange={(code) => setNewTable({ ...newTable, code: code.toUpperCase() })} />
            <TextInput label={label("顯示名稱")} value={newTable.label} fieldKey={fieldKey("new-table", "label")} error={errorFor("new-table", "label")} maxLength={40} onChange={(label) => setNewTable({ ...newTable, label })} />
            <TableShapeSelect value={newTable.shape} fieldKey={fieldKey("new-table", "shape")} error={errorFor("new-table", "shape")} onChange={(shape) => setNewTable({ ...newTable, shape })} />
            <TableRotationSelect value={newTable.rotationDegrees} fieldKey={fieldKey("new-table", "rotationDegrees")} error={errorFor("new-table", "rotationDegrees")} onChange={(rotationDegrees) => setNewTable({ ...newTable, rotationDegrees })} />
            <NumberInput label={label("排序")} value={newTable.sortOrder} fieldKey={fieldKey("new-table", "sortOrder")} error={errorFor("new-table", "sortOrder")} onChange={(sortOrder) => setNewTable({ ...newTable, sortOrder })} />
            <button type="button" disabled={busy} onClick={async () => {
              const nextState = await run({ operation: "CREATE_TABLE", ...newTable }, label("桌位與專屬 QR 已建立。"));
              if (nextState) {
                const nextFloorId = newTable.floorId ?? nextState.floors.find((floor) => floor.name === DEFAULT_DINING_FLOOR_NAME)?.id ?? null;
                if (nextFloorId) setActiveFloorKey(nextFloorId);
                setNewTable({ floorId: nextFloorId, code: "", label: "", isActive: true, sortOrder: nextState.tables.length + 1, shape: "SQUARE", rotationDegrees: 0 });
              }
            }} className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-md border border-stone-300 px-3 text-sm font-semibold disabled:opacity-40"><Plus className="h-4 w-4" />{label("新增")}</button>
            <div className="sm:col-span-2 lg:col-span-6"><FloorSelect floors={floorTabs} value={newTable.floorId} fieldKey={fieldKey("new-table", "floorId")} error={errorFor("new-table", "floorId")} onChange={(floorId) => setNewTable({ ...newTable, floorId })} /></div>
          </div>
          <div className="divide-y divide-stone-200">
            {activeFloorTables.map((table) => {
              const qrUrl = table.qrCode ? `${appUrl.replace(/\/$/, "")}/q/${encodeURIComponent(table.qrCode.token)}` : "";
              return <div key={table.id} className="grid gap-4 py-5 lg:grid-cols-[1fr_160px]">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[120px_1fr_120px_120px_90px]">
                  <TextInput label={label("桌位代碼")} value={table.code} fieldKey={fieldKey(`table-${table.id}`, "code")} error={errorFor(`table-${table.id}`, "code")} maxLength={20} pattern="[A-Za-z0-9-]+" onChange={(code) => updateTable(table.id, { code: code.toUpperCase() })} />
                  <TextInput label={label("顯示名稱")} value={table.label} fieldKey={fieldKey(`table-${table.id}`, "label")} error={errorFor(`table-${table.id}`, "label")} maxLength={40} onChange={(label) => updateTable(table.id, { label })} />
                  <TableShapeSelect value={table.shape} fieldKey={fieldKey(`table-${table.id}`, "shape")} error={errorFor(`table-${table.id}`, "shape")} onChange={(shape) => updateTable(table.id, { shape })} />
                  <TableRotationSelect value={table.rotationDegrees} fieldKey={fieldKey(`table-${table.id}`, "rotationDegrees")} error={errorFor(`table-${table.id}`, "rotationDegrees")} onChange={(rotationDegrees) => updateTable(table.id, { rotationDegrees })} />
                  <NumberInput label={label("排序")} value={table.sortOrder} fieldKey={fieldKey(`table-${table.id}`, "sortOrder")} error={errorFor(`table-${table.id}`, "sortOrder")} onChange={(sortOrder) => updateTable(table.id, { sortOrder })} />
                  <div className="sm:col-span-2 lg:col-span-5"><FloorSelect floors={floorTabs} value={table.floorId} fieldKey={fieldKey(`table-${table.id}`, "floorId")} error={errorFor(`table-${table.id}`, "floorId")} onChange={(floorId) => updateTable(table.id, { floorId })} /></div>
                  <label className="flex min-h-10 items-center gap-2 text-sm sm:col-span-2 lg:col-span-5"><input type="checkbox" checked={table.isActive} onChange={(event) => updateTable(table.id, { isActive: event.target.checked })} />{label("啟用桌位")}</label>
                  <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-5">
                    <button type="button" disabled={busy} onClick={() => void run({ operation: "UPDATE_TABLE", tableId: table.id, floorId: table.floorId, code: table.code, label: table.label, sortOrder: table.sortOrder, isActive: table.isActive, shape: table.shape, rotationDegrees: table.rotationDegrees }, m("{value0} 已儲存。", { value0: table.label }))} className="inline-flex h-10 items-center gap-2 rounded-md bg-stone-900 px-3 text-sm font-semibold text-white"><Save className="h-4 w-4" />{label("儲存")}</button>
                    <button type="button" disabled={busy} onClick={() => { if (window.confirm(m("確定輪替 {value0} 的 QR？舊 QR 將立即失效。", { value0: table.label }))) void run({ operation: "ROTATE_TABLE_QR", tableId: table.id }, label("桌位 QR 已輪替。")); }} className="inline-flex h-10 items-center gap-2 rounded-md border border-stone-300 px-3 text-sm font-semibold"><RotateCw className="h-4 w-4" />{label("輪替 QR")}</button>
                    <button type="button" disabled={busy} onClick={() => { if (window.confirm(m("確定刪除 {value0}？", { value0: table.label }))) void run({ operation: "DELETE_TABLE", tableId: table.id }, label("桌位已刪除。")); }} className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-red-300 text-red-700" title={m("刪除 {value0}", { value0: table.label })}><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
                {qrUrl ? <div className="flex flex-col items-center gap-2 border-l-0 border-stone-200 lg:border-l lg:pl-4"><QRCodeSVG value={qrUrl} size={120} level="M" /><div className="flex flex-wrap justify-center gap-2"><button type="button" onClick={() => void copyShareText(qrUrl, m("{value0} QR 網址", { value0: table.label }))} className="inline-flex min-h-9 items-center gap-1 rounded-md border border-stone-300 px-2 text-xs font-semibold text-teal-800"><Copy className="h-3.5 w-3.5" />{label("複製網址")}</button><Link href={`/merchant/stalls/${stallId}/qr-print?target=table&paper=A4&tableId=${encodeURIComponent(table.id)}`} className="inline-flex min-h-9 items-center gap-1 rounded-md bg-teal-800 px-2 text-xs font-semibold text-white"><FileDown className="h-3.5 w-3.5" />{label("列印此桌")}</Link></div><span className="text-xs text-stone-500">QR v{table.qrCode?.tokenVersion}</span></div> : null}
              </div>;
            })}
            {activeFloorTables.length === 0 ? <p className="py-6 text-sm text-stone-500">{activeFloor?.name ?? label("此樓層")}{label("尚未建立內用桌位。")}</p> : null}
          </div>
        </div>
      </section>

      <section
        id="payment-options"
        data-module-section="payments"
        className={`${isView("payments") ? "" : "hidden "}border-b border-stone-200 scroll-mt-24`}
      >
        <CollapsibleSectionSummary icon={WalletCards} title={label("付款方式")} level={3} />
        <div className="pb-6">
          <div className="grid gap-2 border-b border-stone-200 pb-4 sm:grid-cols-[110px_1fr_150px_80px_auto]">
            <TextInput label={label("代碼")} value={newPayment.code} fieldKey={fieldKey("new-payment", "code")} error={errorFor("new-payment", "code")} maxLength={30} pattern="[A-Za-z0-9_-]+" onChange={(code) => setNewPayment({ ...newPayment, code: code.toUpperCase() })} />
            <TextInput label={label("名稱")} value={newPayment.name} fieldKey={fieldKey("new-payment", "name")} error={errorFor("new-payment", "name")} onChange={(name) => setNewPayment({ ...newPayment, name })} />
            <PaymentKind value={newPayment.kind} fieldKey={fieldKey("new-payment", "kind")} error={errorFor("new-payment", "kind")} onChange={(kind) => setNewPayment({ ...newPayment, kind })} />
            <NumberInput label={label("排序")} value={newPayment.sortOrder} fieldKey={fieldKey("new-payment", "sortOrder")} error={errorFor("new-payment", "sortOrder")} onChange={(sortOrder) => setNewPayment({ ...newPayment, sortOrder })} />
            <button type="button" disabled={busy} onClick={async () => {
              if (await run({ operation: "CREATE_PAYMENT_OPTION", ...newPayment }, label("付款方式已新增。"))) setNewPayment({ code: "", name: "", kind: "CUSTOM", isEnabled: true, sortOrder: state.paymentOptions.length + 2 });
            }} className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-md border border-stone-300 px-3 text-sm font-semibold disabled:opacity-40"><Plus className="h-4 w-4" />{label("新增")}</button>
          </div>
          <div className="divide-y divide-stone-200">{state.paymentOptions.map((option) => {
            const scope = `payment-${option.id}`;
            return <div key={option.id} className="grid gap-2 py-4 sm:grid-cols-[110px_1fr_150px_80px_auto] sm:items-end">
              <TextInput label={label("代碼")} value={option.code} fieldKey={fieldKey(scope, "code")} error={errorFor(scope, "code")} maxLength={30} pattern="[A-Za-z0-9_-]+" onChange={(code) => updatePayment(option.id, { code: code.toUpperCase() })} />
              <TextInput label={label("名稱")} value={option.name} fieldKey={fieldKey(scope, "name")} error={errorFor(scope, "name")} onChange={(name) => updatePayment(option.id, { name })} />
              <PaymentKind value={option.kind} fieldKey={fieldKey(scope, "kind")} error={errorFor(scope, "kind")} onChange={(kind) => updatePayment(option.id, { kind })} />
              <NumberInput label={label("排序")} value={option.sortOrder} fieldKey={fieldKey(scope, "sortOrder")} error={errorFor(scope, "sortOrder")} onChange={(sortOrder) => updatePayment(option.id, { sortOrder })} />
              <div className="flex flex-wrap gap-2">
                <button type="button" role="switch" aria-checked={option.isEnabled} onClick={() => updatePayment(option.id, { isEnabled: !option.isEnabled })} className="min-h-11 min-w-11 rounded-md border border-stone-300 px-3 text-xs font-semibold">{option.isEnabled ? label("已啟用") : label("已停用")}</button>
                <button type="button" title={m("儲存 {value0}", { value0: option.name })} onClick={() => void run({ operation: "UPDATE_PAYMENT_OPTION", paymentOptionId: option.id, code: option.code, name: option.name, kind: option.kind, isEnabled: option.isEnabled, sortOrder: option.sortOrder }, label("付款方式已儲存。"))} className="grid h-11 w-11 place-items-center rounded-md bg-stone-900 text-white"><Save className="h-4 w-4" /></button>
                <button type="button" title={m("刪除 {value0}", { value0: option.name })} aria-haspopup="dialog" onClick={event => { event.currentTarget.focus(); setPendingPayment(option); }} className="grid h-11 w-11 place-items-center rounded-md border border-red-300 text-red-700"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>;
          })}</div>
        </div>
      </section>

      {pendingPayment && <ConfirmDeleteDialog
        title={m("刪除付款方式")}
        description={m("確定刪除 {value0}？歷史付款仍會保留名稱。", { value0: pendingPayment.name })}
        cancelLabel={m("取消")} deleteLabel={m("刪除")}
        onCancel={cancelPaymentDelete}
        onConfirm={() => {
          setPendingPayment(null);
          void run({ operation: "DELETE_PAYMENT_OPTION", paymentOptionId: pendingPayment.id }, label("付款方式已刪除。"));
        }}
      />}

      <section
        id="discount-options"
        data-module-section="discounts"
        className={`${isView("discounts") ? "" : "hidden "}scroll-mt-24 border-b border-stone-200`}
      >
        <CollapsibleSectionSummary icon={Percent} title={label("結帳折扣")} level={3} />
        <div className="pb-6">
          <div className="grid gap-2 border-b border-stone-200 pb-4 sm:grid-cols-[1fr_130px_80px_auto]"><TextInput label={label("折扣名稱")} value={newDiscount.name} fieldKey={fieldKey("new-discount", "name")} error={errorFor("new-discount", "name")} onChange={(name) => setNewDiscount({ ...newDiscount, name })} /><PercentInput value={newDiscount.rateBps} fieldKey={fieldKey("new-discount", "rateBps")} error={errorFor("new-discount", "rateBps")} onChange={(rateBps) => setNewDiscount({ ...newDiscount, rateBps })} /><NumberInput label={label("排序")} value={newDiscount.sortOrder} fieldKey={fieldKey("new-discount", "sortOrder")} error={errorFor("new-discount", "sortOrder")} onChange={(sortOrder) => setNewDiscount({ ...newDiscount, sortOrder })} /><button type="button" disabled={busy} onClick={async () => { if (await run({ operation: "CREATE_DISCOUNT", ...newDiscount }, label("折扣已新增。"))) setNewDiscount({ name: "", rateBps: 9000, isEnabled: true, sortOrder: state.discounts.length + 2 }); }} className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-md border border-stone-300 px-3 text-sm font-semibold"><Plus className="h-4 w-4" />{label("新增")}</button></div>
          <div className="divide-y divide-stone-200">{state.discounts.map((discount) => {
            const scope = `discount-${discount.id}`;
            return <div key={discount.id} className="grid gap-2 py-4 sm:grid-cols-[1fr_130px_80px_auto] sm:items-end"><TextInput label={label("折扣名稱")} value={discount.name} fieldKey={fieldKey(scope, "name")} error={errorFor(scope, "name")} onChange={(name) => updateDiscount(discount.id, { name })} /><PercentInput value={discount.rateBps} fieldKey={fieldKey(scope, "rateBps")} error={errorFor(scope, "rateBps")} onChange={(rateBps) => updateDiscount(discount.id, { rateBps })} /><NumberInput label={label("排序")} value={discount.sortOrder} fieldKey={fieldKey(scope, "sortOrder")} error={errorFor(scope, "sortOrder")} onChange={(sortOrder) => updateDiscount(discount.id, { sortOrder })} /><div className="flex gap-2"><button type="button" role="switch" aria-checked={discount.isEnabled} onClick={() => updateDiscount(discount.id, { isEnabled: !discount.isEnabled })} className="h-10 rounded-md border border-stone-300 px-3 text-xs font-semibold">{discount.isEnabled ? label("已啟用") : label("已停用")}</button><button type="button" title={m("儲存 {value0}", { value0: discount.name })} onClick={() => void run({ operation: "UPDATE_DISCOUNT", discountId: discount.id, name: discount.name, rateBps: discount.rateBps, isEnabled: discount.isEnabled, sortOrder: discount.sortOrder }, label("折扣已儲存。"))} className="grid h-10 w-10 place-items-center rounded-md bg-stone-900 text-white"><Save className="h-4 w-4" /></button><button type="button" title={m("刪除 {value0}", { value0: discount.name })} onClick={() => { if (window.confirm(m("確定刪除 {value0}？", { value0: discount.name }))) void run({ operation: "DELETE_DISCOUNT", discountId: discount.id }, label("折扣已刪除。")); }} className="grid h-10 w-10 place-items-center rounded-md border border-red-300 text-red-700"><Trash2 className="h-4 w-4" /></button></div></div>;
          })}</div>
        </div>
      </section>
      {lotteryProductPicker ? <LotteryProductPickerDialog
        title={lotteryProductPicker.target.kind === "base"
          ? label("選擇一般抽獎商品")
          : label("選擇節慶活動商品")}
        products={state.upsellProducts}
        initialProductIds={lotteryProductPicker.productIds}
        translate={label}
        onClose={() => setLotteryProductPicker(null)}
        onApply={applyLotteryProductPicker}
      /> : null}
      {message ? <SettingsFeedbackDialog message={message} kind={messageKind} onClose={() => setMessage("")} focusAfterClose={() => managerRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()} /> : null}
        </div>
      </div>
    </section>
  );
}

function LotteryProductPickerDialog({
  title,
  products,
  initialProductIds,
  translate,
  onClose,
  onApply,
}: {
  title: string;
  products: ModuleState["upsellProducts"];
  initialProductIds: string[];
  translate: (value: string) => string;
  onClose: () => void;
  onApply: (productIds: string[]) => void;
}) {
  const maxProductCount = 100;
  const [search, setSearch] = useState("");
  const [selectedProductIds, setSelectedProductIds] = useState(initialProductIds);
  const [expandedCategoryIds, setExpandedCategoryIds] = useState<Set<string>>(() => new Set());
  const [expandedGroupIds, setExpandedGroupIds] = useState<Set<string>>(() => new Set());
  const dialogRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    dialogRef.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [onClose]);
  const availableProducts = useMemo(() => products
    .filter((product) => product.kind === "SINGLE")
    .filter((product) => {
      const normalizedSearch = search.trim().toLocaleLowerCase("zh-TW");
      if (!normalizedSearch) return true;
      return [product.name, product.categoryName, product.groupName ?? ""]
        .some((value) => value.toLocaleLowerCase("zh-TW").includes(normalizedSearch));
    })
    .sort((left, right) => left.categorySortOrder - right.categorySortOrder
      || left.groupSortOrder - right.groupSortOrder
      || left.name.localeCompare(right.name, "zh-TW")), [products, search]);
  const categories = useMemo(() => {
    const categoryMap = new Map<string, {
      id: string;
      name: string;
      sortOrder: number;
      groups: Map<string, { id: string; name: string; sortOrder: number; products: typeof availableProducts }>;
    }>();
    for (const product of availableProducts) {
      const category = categoryMap.get(product.categoryId) ?? {
        id: product.categoryId,
        name: product.categoryName,
        sortOrder: product.categorySortOrder,
        groups: new Map(),
      };
      categoryMap.set(product.categoryId, category);
      const groupKey = product.groupId ?? `ungrouped:${product.categoryId}`;
      const group = category.groups.get(groupKey) ?? {
        id: groupKey,
        name: product.groupName ?? translate("未分組"),
        sortOrder: product.groupSortOrder,
        products: [],
      };
      group.products.push(product);
      category.groups.set(groupKey, group);
    }
    return [...categoryMap.values()]
      .sort((left, right) => left.sortOrder - right.sortOrder || left.name.localeCompare(right.name, "zh-TW"))
      .map((category) => ({
        ...category,
        groups: [...category.groups.values()].sort((left, right) => (
          left.sortOrder - right.sortOrder || left.name.localeCompare(right.name, "zh-TW")
        )),
      }));
  }, [availableProducts, translate]);

  function toggleProduct(productId: string) {
    setSelectedProductIds((current) => {
      if (current.includes(productId)) return current.filter((id) => id !== productId);
      return current.length >= maxProductCount ? current : [...current, productId];
    });
  }

  function setGroupProducts(productIds: string[], selected: boolean) {
    setSelectedProductIds((current) => {
      if (!selected) return current.filter((id) => !productIds.includes(id));
      const additions = productIds
        .filter((id) => !current.includes(id))
        .slice(0, Math.max(0, maxProductCount - current.length));
      return [...current, ...additions];
    });
  }

  return <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-3 sm:p-6" role="presentation">
    <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="lottery-product-picker-title" className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
      <div className="flex items-start gap-3 border-b border-stone-200 p-4 sm:p-5">
        <div className="min-w-0 flex-1">
          <h2 id="lottery-product-picker-title" className="text-xl font-bold text-stone-950">{title}</h2>
          <p className="mt-1 text-sm text-stone-500">{translate("依分類與商品群組展開；可搜尋商品，最多選擇 100 項。")}</p>
        </div>
        <button type="button" onClick={onClose} aria-label={translate("關閉商品選擇")} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-stone-300"><X className="h-5 w-5" /></button>
      </div>
      <div className="border-b border-stone-200 p-4">
        <label className="relative block">
          <span className="sr-only">{translate("搜尋商品")}</span>
          <Search className="pointer-events-none absolute left-3 top-3.5 h-5 w-5 text-stone-400" />
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} maxLength={120} placeholder={translate("搜尋商品、分類或群組")} className="h-12 w-full rounded-xl border border-stone-300 pl-11 pr-3 text-base" />
        </label>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <div className="grid gap-3">
          {categories.map((category) => {
            const categoryProducts = category.groups.flatMap((group) => group.products);
            const categorySelectedCount = categoryProducts.filter((product) => selectedProductIds.includes(product.id)).length;
            const searchMode = Boolean(search.trim());
            return <details
              key={category.id}
              className="group rounded-xl border border-stone-200"
              open={searchMode || expandedCategoryIds.has(category.id)}
              onToggle={(event) => {
                if (searchMode) return;
                const isOpen = event.currentTarget.open;
                setExpandedCategoryIds((current) => updateExpandedIds(
                  current,
                  category.id,
                  isOpen,
                ));
              }}
            >
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 [&::-webkit-details-marker]:hidden">
                <ChevronRight className="h-5 w-5 shrink-0 transition-transform group-open:rotate-90" />
                <span className="min-w-0 flex-1 truncate font-semibold">{category.name}</span>
                <span className="text-xs font-semibold text-violet-800">{categorySelectedCount}/{categoryProducts.length}</span>
              </summary>
              <div className="grid gap-3 border-t border-stone-200 p-3">
                {category.groups.map((group) => {
                  const enabledProductIds = group.products.filter((product) => product.isEnabled).map((product) => product.id);
                  const selectedCount = group.products.filter((product) => selectedProductIds.includes(product.id)).length;
                  return <details
                    key={group.id}
                    className="group/group rounded-xl bg-stone-50"
                    open={searchMode || expandedGroupIds.has(group.id)}
                    onToggle={(event) => {
                      if (searchMode) return;
                      const isOpen = event.currentTarget.open;
                      setExpandedGroupIds((current) => updateExpandedIds(
                        current,
                        group.id,
                        isOpen,
                      ));
                    }}
                  >
                    <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-3 [&::-webkit-details-marker]:hidden">
                      <ChevronRight className="h-4 w-4 shrink-0 transition-transform group-open/group:rotate-90" />
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{group.name}</span>
                      <span className="text-xs text-stone-500">{selectedCount}/{group.products.length}</span>
                    </summary>
                    <div className="border-t border-stone-200 p-3">
                      <div className="mb-3 flex flex-wrap gap-2">
                        <button type="button" onClick={() => setGroupProducts(enabledProductIds, true)} className="min-h-10 rounded-lg border border-violet-300 bg-white px-3 text-xs font-semibold text-violet-900">{translate("全選此群組")}</button>
                        <button type="button" onClick={() => setGroupProducts(group.products.map((product) => product.id), false)} className="min-h-10 rounded-lg border border-stone-300 bg-white px-3 text-xs font-semibold">{translate("清除此群組")}</button>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {group.products.map((product) => {
                          const selected = selectedProductIds.includes(product.id);
                          return <button
                            key={product.id}
                            type="button"
                            role="switch"
                            aria-checked={selected}
                             disabled={!selected && (!product.isEnabled || selectedProductIds.length >= maxProductCount)}
                             data-testid="lottery-product-picker-switch"
                             data-product-id={product.id}
                             onClick={() => toggleProduct(product.id)}
                            className={`flex min-h-16 items-center justify-between gap-3 rounded-xl border-2 px-3 text-left text-sm disabled:cursor-not-allowed disabled:opacity-45 ${selected ? "border-violet-700 bg-violet-50" : "border-stone-300 bg-white"}`}
                          >
                            <span className="min-w-0">
                              <span className="block break-words font-semibold">{product.name}</span>
                              <span className="mt-1 block text-xs text-stone-500">{!product.isEnabled ? translate("攤位已停用") : product.isSoldOut ? translate("目前售完，仍保留設定") : translate("可供抽選")}</span>
                            </span>
                            <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-semibold ${selected ? "bg-violet-700 text-white" : "bg-stone-200 text-stone-600"}`}>{selected ? translate("已加入") : translate("未加入")}</span>
                          </button>;
                        })}
                      </div>
                    </div>
                  </details>;
                })}
              </div>
            </details>;
          })}
          {categories.length === 0 ? <p className="rounded-xl border border-dashed border-stone-300 p-5 text-center text-sm text-stone-600">{translate(search ? "找不到符合搜尋條件的商品。" : "此攤位尚無可設定的一般商品。請先新增並分派商品。")}</p> : null}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 border-t border-stone-200 bg-white p-4">
        <button type="button" onClick={onClose} className="min-h-12 rounded-xl border border-stone-300 px-4 font-semibold">{translate("取消")}</button>
        <button type="button" onClick={() => onApply(selectedProductIds)} className="min-h-12 rounded-xl bg-violet-700 px-4 font-semibold text-white">{translate("套用")} {selectedProductIds.length}/{maxProductCount} {translate("項")}</button>
      </div>
    </section>
  </div>;
}

function updateExpandedIds(current: Set<string>, id: string, isOpen: boolean) {
  if (current.has(id) === isOpen) return current;
  const next = new Set(current);
  if (isOpen) next.add(id);
  else next.delete(id);
  return next;
}

function ModuleSwitch({ label, icon, checked, disabled = false, onChange }: { label: string; icon?: React.ReactNode; checked: boolean; disabled?: boolean; onChange: (value: boolean) => void }) {
  const { label: translateLabel } = useMerchantMessages();
  return <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)} className={`flex min-h-12 items-center gap-3 rounded-md border px-3 text-left text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-70 ${checked ? "border-teal-700 bg-teal-50 text-teal-900" : "border-stone-300 bg-white text-stone-600"}`}>{icon ? <span aria-hidden="true" className="grid h-5 w-5 shrink-0 place-items-center">{icon}</span> : null}<span>{label}</span><span className="ml-auto text-xs">{checked ? translateLabel("開啟") : translateLabel("關閉")}</span></button>;
}

function TextInput({ label, value, fieldKey: controlFieldKey, error, maxLength = 50, pattern, onChange }: {
  label: string;
  value: string;
  fieldKey?: string;
  error?: string;
  maxLength?: number;
  pattern?: string;
  onChange: (value: string) => void;
}) {
  return <label className="text-xs font-medium text-stone-600">{label}<input {...validationAttributes(controlFieldKey, error)} type="text" value={value} onChange={(event) => onChange(event.target.value)} maxLength={maxLength} pattern={pattern} className={inputClass(error)} /><FieldError fieldKey={controlFieldKey} error={error} /></label>;
}

function NumberInput({ label, value, fieldKey: controlFieldKey, error, min = 0, max = 10000, onChange }: {
  label: string;
  value: number;
  fieldKey?: string;
  error?: string;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
}) {
  return <label className="text-xs font-medium text-stone-600">{label}<input {...validationAttributes(controlFieldKey, error)} type="number" min={min} max={max} value={value} onChange={(event) => onChange(Number(event.target.value))} className={inputClass(error)} /><FieldError fieldKey={controlFieldKey} error={error} /></label>;
}

function DateInput({ label, value, fieldKey: controlFieldKey, error, onChange }: {
  label: string;
  value: string;
  fieldKey?: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  return <label className="text-xs font-medium text-stone-600">{label}<input {...validationAttributes(controlFieldKey, error)} type="date" value={value} onChange={(event) => onChange(event.target.value)} className={inputClass(error)} /><FieldError fieldKey={controlFieldKey} error={error} /></label>;
}

function PercentInput({ value, fieldKey: controlFieldKey, error, onChange }: { value: number; fieldKey?: string; error?: string; onChange: (value: number) => void }) {
  const { label } = useMerchantMessages();
  return <label className="text-xs font-medium text-stone-600">{label("付款比例（%）")}<input {...validationAttributes(controlFieldKey, error)} type="number" min={1} max={100} step={1} value={value / 100} onChange={(event) => onChange(Math.round(Number(event.target.value) * 100))} className={inputClass(error)} /><FieldError fieldKey={controlFieldKey} error={error} /></label>;
}

function PaymentKind({ value, fieldKey: controlFieldKey, error, onChange }: { value: PaymentDraft["kind"]; fieldKey?: string; error?: string; onChange: (value: PaymentDraft["kind"]) => void }) {
  const { label } = useMerchantMessages();
  return <label className="text-xs font-medium text-stone-600">{label("類型")}<select {...validationAttributes(controlFieldKey, error)} value={value} onChange={(event) => onChange(event.target.value as PaymentDraft["kind"])} className={`${inputClass(error)} bg-white`}><option value="CASH">{label("現金")}</option><option value="LINE_PAY">LINE Pay</option><option value="JKO_PAY">{label("街口支付")}</option><option value="CUSTOM">{label("自訂")}</option></select><FieldError fieldKey={controlFieldKey} error={error} /></label>;
}

function FloorSelect({ floors, value, fieldKey: controlFieldKey, error, onChange }: {
  floors: ReturnType<typeof getDiningFloorTabs>;
  value: string | null;
  fieldKey?: string;
  error?: string;
  onChange: (value: string | null) => void;
}) {
  const { label } = useMerchantMessages();
  return <label className="text-xs font-medium text-stone-600">{label("樓層")}<select {...validationAttributes(controlFieldKey, error)} value={value ?? ""} onChange={(event) => onChange(event.target.value || null)} className={`${inputClass(error)} bg-white`}>{floors.map((floor) => <option key={floor.key} value={floor.id ?? ""}>{floor.name}{floor.isVirtual ? label("（尚未建立）") : ""}</option>)}</select><FieldError fieldKey={controlFieldKey} error={error} /></label>;
}

function TableShapeSelect({ value, fieldKey: controlFieldKey, error, onChange }: {
  value: DiningTableShape;
  fieldKey?: string;
  error?: string;
  onChange: (value: DiningTableShape) => void;
}) {
  const { label } = useMerchantMessages();
  return <label className="text-xs font-medium text-stone-600">{label("桌型")}<select {...validationAttributes(controlFieldKey, error)} value={value} onChange={(event) => onChange(event.target.value as DiningTableShape)} className={`${inputClass(error)} bg-white`}>{DINING_TABLE_SHAPES.map((shape) => <option key={shape} value={shape}>{label(diningTableShapeLabels[shape])}</option>)}</select><FieldError fieldKey={controlFieldKey} error={error} /></label>;
}

function TableRotationSelect({ value, fieldKey: controlFieldKey, error, onChange }: {
  value: number;
  fieldKey?: string;
  error?: string;
  onChange: (value: number) => void;
}) {
  const { label } = useMerchantMessages();
  return <label className="text-xs font-medium text-stone-600">{label("旋轉角度")}<select {...validationAttributes(controlFieldKey, error)} value={value} onChange={(event) => onChange(Number(event.target.value))} className={`${inputClass(error)} bg-white`}>{Array.from({ length: 24 }, (_, index) => index * 15).map((rotation) => <option key={rotation} value={rotation}>{rotation}°</option>)}</select><FieldError fieldKey={controlFieldKey} error={error} /></label>;
}

function fieldKey(scope: string, field: string) {
  return `${scope}:${field}`;
}

function fieldErrorId(controlFieldKey: string) {
  return `stall-module-${controlFieldKey.replace(/[^a-zA-Z0-9_-]/g, "-")}-error`;
}

function validationAttributes(controlFieldKey?: string, error?: string) {
  return {
    "data-field-key": controlFieldKey,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": controlFieldKey && error ? fieldErrorId(controlFieldKey) : undefined,
  };
}

function inputClass(error?: string) {
  return `mt-1 h-11 w-full rounded-md border px-2 text-sm ${error ? "border-red-500 bg-red-50" : "border-stone-300"}`;
}

function formatPercentage(rateBps: number) {
  return `${Number((rateBps / 100).toFixed(2))}%`;
}

function FieldError({ fieldKey: controlFieldKey, error }: { fieldKey?: string; error?: string }) {
  return controlFieldKey && error
    ? <span id={fieldErrorId(controlFieldKey)} role="alert" className="mt-1 block text-xs font-medium text-red-700">{error}</span>
    : null;
}

function commandFieldScope(command: Record<string, unknown>) {
  switch (command.operation) {
    case "CREATE_FLOOR": return "new-floor";
    case "UPDATE_FLOOR": return `floor-${String(command.floorId)}`;
    case "CREATE_TABLE": return "new-table";
    case "UPDATE_TABLE": return `table-${String(command.tableId)}`;
    case "UPDATE_TABLE_LAYOUT": return "table-layout";
    case "UPDATE_LOCALES": return "locales";
    case "CREATE_PAYMENT_OPTION": return "new-payment";
    case "UPDATE_PAYMENT_OPTION": return `payment-${String(command.paymentOptionId)}`;
    case "CREATE_DISCOUNT": return "new-discount";
    case "UPDATE_DISCOUNT": return `discount-${String(command.discountId)}`;
    default: return "modules";
  }
}

export function mergeModuleStateAfterCommand(
  draftState: ModuleState,
  savedState: ModuleState,
  serverState: ModuleState,
  command: Record<string, unknown>,
): ModuleState {
  const merged: ModuleState = {
    settings: mergeDirtyRecord(draftState.settings, savedState.settings, serverState.settings),
    floors: mergeDirtyEntities(draftState.floors, savedState.floors, serverState.floors),
    tables: mergeDirtyEntities(draftState.tables, savedState.tables, serverState.tables),
    upsellProducts: serverState.upsellProducts,
    paymentOptions: mergeDirtyEntities(
      draftState.paymentOptions,
      savedState.paymentOptions,
      serverState.paymentOptions,
    ),
    discounts: mergeDirtyEntities(draftState.discounts, savedState.discounts, serverState.discounts),
  };

  switch (command.operation) {
    case "UPDATE_MODULES":
      merged.settings = {
        ...serverState.settings,
        enabledLocales: merged.settings.enabledLocales,
      };
      break;
    case "UPDATE_LOCALES":
      merged.settings.enabledLocales = serverState.settings.enabledLocales;
      break;
    case "UPDATE_FLOOR":
      merged.floors = replaceServerEntity(merged.floors, serverState.floors, String(command.floorId));
      break;
    case "UPDATE_TABLE":
      merged.tables = replaceServerEntity(merged.tables, serverState.tables, String(command.tableId));
      break;
    case "UPDATE_TABLE_LAYOUT": {
      const submittedTableIds = new Set(
        Array.isArray(command.tables)
          ? command.tables.flatMap((table) => (
              table && typeof table === "object" && "tableId" in table
                ? [String(table.tableId)]
                : []
            ))
          : [],
      );
      const serverTables = new Map(serverState.tables.map((table) => [table.id, table]));
      merged.tables = merged.tables.map((table) => {
        const serverTable = serverTables.get(table.id);
        return submittedTableIds.has(table.id) && serverTable
          ? { ...table, layoutX: serverTable.layoutX, layoutY: serverTable.layoutY }
          : table;
      });
      break;
    }
    case "ROTATE_TABLE_QR": {
      const tableId = String(command.tableId);
      const serverTable = serverState.tables.find((table) => table.id === tableId);
      if (serverTable) {
        merged.tables = merged.tables.map((table) => (
          table.id === tableId ? { ...table, qrCode: serverTable.qrCode } : table
        ));
      }
      break;
    }
    case "UPDATE_PAYMENT_OPTION":
      merged.paymentOptions = replaceServerEntity(
        merged.paymentOptions,
        serverState.paymentOptions,
        String(command.paymentOptionId),
      );
      break;
    case "UPDATE_DISCOUNT":
      merged.discounts = replaceServerEntity(
        merged.discounts,
        serverState.discounts,
        String(command.discountId),
      );
      break;
  }

  const enabledDiscountIds = new Set(
    serverState.discounts.filter((discount) => discount.isEnabled).map((discount) => discount.id),
  );
  merged.settings.lotteryDiscountChances = merged.settings.lotteryDiscountChances.filter(
    (chance) => enabledDiscountIds.has(chance.discountOptionId),
  );
  const firstLotteryDiscount = merged.settings.lotteryDiscountChances[0] ?? null;
  merged.settings.lotteryDiscountOptionId = firstLotteryDiscount?.discountOptionId ?? null;
  merged.settings.lotteryDiscountWinRateBps = firstLotteryDiscount?.winRateBps ?? 0;

  return merged;
}

function mergeDirtyRecord<T extends object>(draft: T, saved: T, server: T): T {
  const merged = { ...server } as T;
  for (const key of Object.keys(server) as Array<keyof T>) {
    if (!sameValue(draft[key], saved[key])) merged[key] = draft[key];
  }
  return merged;
}

function mergeDirtyEntities<T extends { id: string }>(draft: T[], saved: T[], server: T[]): T[] {
  const draftById = new Map(draft.map((entity) => [entity.id, entity]));
  const savedById = new Map(saved.map((entity) => [entity.id, entity]));
  return server.map((entity) => {
    const draftEntity = draftById.get(entity.id);
    const savedEntity = savedById.get(entity.id);
    return draftEntity && savedEntity
      ? mergeDirtyRecord(draftEntity, savedEntity, entity)
      : entity;
  });
}

function replaceServerEntity<T extends { id: string }>(merged: T[], server: T[], entityId: string): T[] {
  const serverEntity = server.find((entity) => entity.id === entityId);
  return serverEntity
    ? merged.map((entity) => entity.id === entityId ? serverEntity : entity)
    : merged;
}

function sameValue(left: unknown, right: unknown) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function omitScopeErrors(current: Record<string, string>, scope: string) {
  return Object.fromEntries(Object.entries(current).filter(([key]) => !key.startsWith(`${scope}:`)));
}

function parseFieldErrors(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => (
    typeof entry[1] === "string" && Boolean(entry[1].trim())
  )));
}

function focusFirstInvalidField(container: HTMLElement | null, scope: string, fieldErrors: Record<string, string>) {
  const firstField = Object.keys(fieldErrors)[0];
  if (!firstField) return;
  requestAnimationFrame(() => {
    const control = container?.querySelector<HTMLElement>(`[data-field-key="${CSS.escape(fieldKey(scope, firstField))}"]`);
    control?.focus();
  });
}
