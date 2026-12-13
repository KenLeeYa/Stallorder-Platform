"use client";

import { useMerchantMessages } from "@/lib/messages/merchant-client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { QrCodeState, StallOrderingState, UserRole } from "@prisma/client";
import { QRCodeSVG } from "qrcode.react";
import { Ban, BarChart3, CircleStop, Copy, ExternalLink, FileDown, Package, PackageCheck, PackageX, Pause, Play, RotateCw, X } from "lucide-react";
import { StallCatalogSettings, type StallCatalogProduct } from "@/components/stall-catalog-settings";
import { csrfHeaders } from "@/lib/csrf-client";
import { roleLabels } from "@/lib/rbac";

type QrState = { token: string; state: QrCodeState; tokenVersion: number } | null;
type ControlAction = "PAUSE" | "RESUME" | "REVOKE_QR" | "ROTATE_QR" | "MARK_SOLD_OUT" | "MARK_AVAILABLE" | "CLOSE" | "OPEN";

type Props = {
  stall: { id: string; name: string; slug: string; code: string; currency: string; orderingState: StallOrderingState; isSoldOut: boolean };
  products: StallCatalogProduct[];
  sourceStalls: Array<{ id: string; name: string; code: string }>;
  sharedCatalogUrl?: string;
  appBaseUrl: string;
  qrCode: QrState;
  account: { displayName: string; role: UserRole };
};

const qrLabels: Record<QrCodeState, string> = { ACTIVE: "啟用中", PAUSED: "已暫停", EXPIRED: "已到期", REVOKED: "已撤銷" };
const orderingLabels: Record<StallOrderingState, string> = { OPEN: "開放點餐", PAUSED: "暫停點餐", CLOSED: "已關閉點餐" };

export function MerchantProducts({ stall, products, sourceStalls, sharedCatalogUrl, appBaseUrl, qrCode, account }: Props) {
  const { label } = useMerchantMessages();
  const [orderingSnapshot, setOrderingSnapshot] = useState({ stallId: stall.id, value: { orderingState: stall.orderingState, isSoldOut: stall.isSoldOut, qrCode } });
  const ordering = orderingSnapshot.stallId === stall.id ? orderingSnapshot.value : { orderingState: stall.orderingState, isSoldOut: stall.isSoldOut, qrCode };
  const [messageState, setMessageState] = useState({ stallId: stall.id, text: "" });
  const message = messageState.stallId === stall.id ? messageState.text : "";
  const setMessage = (text: string) => setMessageState({ stallId: stall.id, text });
  const [menuLinkState, setMenuLinkState] = useState({ stallId: stall.id, text: "" });
  const menuLinkMessage = menuLinkState.stallId === stall.id ? menuLinkState.text : "";
  const setMenuLinkMessage = (text: string) => setMenuLinkState({ stallId: stall.id, text });
  const [isSaving, setIsSaving] = useState(false);
  const [catalogDialogStallId, setCatalogDialogStallId] = useState<string | null>(null);
  const catalogDialogOpen = catalogDialogStallId === stall.id;
  const [compactCatalog, setCompactCatalog] = useState(false);
  const catalogTriggerRef = useRef<HTMLButtonElement>(null);
  const catalogCloseRef = useRef<HTMLButtonElement>(null);
  const catalogPaneRef = useRef<HTMLElement>(null);
  const orderUrl = useMemo(() => ordering.qrCode ? `${appBaseUrl.replace(/\/$/, "")}/q/${ordering.qrCode.token}` : "", [appBaseUrl, ordering.qrCode]);
  const publicStorefrontPath = `/store/${encodeURIComponent(stall.code.trim().toLowerCase())}`;

  useEffect(() => {
    const viewport = window.matchMedia("(max-width: 767px)");
    const update = () => setCompactCatalog(viewport.matches);
    update();
    viewport.addEventListener("change", update);
    return () => viewport.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!catalogDialogOpen || !compactCatalog) return;
    const pane = catalogPaneRef.current;
    if (!pane) return;
    const previousOverflow = document.body.style.overflow;
    const background: Array<{ element: HTMLElement; inert: boolean }> = [];
    for (let current: HTMLElement | null = pane; current?.parentElement; current = current.parentElement) {
      for (const sibling of current.parentElement.children) {
        if (sibling === current || !(sibling instanceof HTMLElement)) continue;
        background.push({ element: sibling, inert: sibling.inert });
        sibling.inert = true;
      }
    }
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => catalogCloseRef.current?.focus(), 0);
    const focusable = () => [...pane.querySelectorAll<HTMLElement>(
      'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    )].filter((element) => element.getClientRects().length > 0 && !element.closest("[inert]"));
    const onKeyDown = (event: KeyboardEvent) => {
      const childDialog = (event.target as Element | null)?.closest('dialog[open], [role="dialog"][aria-modal="true"]');
      if (childDialog && childDialog !== pane) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeCatalogDialog();
        return;
      }
      if (event.key !== "Tab") return;
      const elements = focusable();
      const first = elements[0];
      const last = elements.at(-1);
      if (!first || !last) return;
      if (!pane.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      for (const item of background) item.element.inert = item.inert;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [catalogDialogOpen, compactCatalog]);

  function closeCatalogDialog() {
    setCatalogDialogStallId(null);
    window.requestAnimationFrame(() => catalogTriggerRef.current?.focus());
  }

  async function requestOrderingUpdate(body: Record<string, unknown>) {
    setMessage("");
    setIsSaving(true);
    try {
      const response = await fetch(`/api/stalls/${stall.slug}/ordering`, { method: "PATCH", headers: csrfHeaders(), body: JSON.stringify(body) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? label("目前無法更新點餐設定。"));
      setOrderingSnapshot({ stallId: stall.id, value: { orderingState: payload.state.orderingState, isSoldOut: payload.state.isSoldOut, qrCode: payload.state.qrCode } });
      setMessage(label("點餐設定已更新。"));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : label("網路連線中斷，請稍後再試。"));
    } finally {
      setIsSaving(false);
    }
  }

  async function runControl(action: ControlAction) {
    if ((action === "REVOKE_QR" || action === "ROTATE_QR") && !window.confirm(action === "REVOKE_QR" ? label("確定撤銷目前的 QR Code？撤銷後無法恢復。") : label("確定輪替 QR token？現有印刷 QR Code 將立即失效。"))) return;
    await requestOrderingUpdate({ action });
  }

  async function copyPublicStorefrontUrl() {
    setMenuLinkMessage("");
    const publicMenuUrl = new URL(publicStorefrontPath, window.location.origin).toString();
    try {
      await navigator.clipboard.writeText(publicMenuUrl);
      setMenuLinkMessage(label("統一公開連結已複製。"));
    } catch {
      window.prompt(label("請複製統一公開連結"), publicMenuUrl);
      setMenuLinkMessage(label("請在提示視窗中複製公開菜單連結。"));
    }
  }

  return (
    <main className="mx-auto grid min-h-[calc(100dvh-76px)] max-w-7xl gap-6 px-4 py-5 md:px-8 md:h-[calc(100dvh-76px)] md:min-h-0 md:grid-cols-[340px_minmax(0,1fr)] md:overflow-hidden">
      <aside className="h-fit min-h-0 md:h-full md:overflow-y-auto md:overscroll-contain md:pr-3">
        <div><p className="text-sm font-medium text-teal-800">{label("攤位管理")}</p><p className="mt-1 text-xs text-stone-500">{account.displayName} · {label(roleLabels[account.role])}</p></div>
        <h1 className="mt-2 text-3xl font-semibold">{stall.name}</h1>

        <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold">
          <span className="rounded-md bg-teal-50 px-2 py-1 text-teal-800">{label(orderingLabels[ordering.orderingState])}</span>
          <span className={`rounded-md px-2 py-1 ${ordering.isSoldOut ? "bg-red-50 text-red-800" : "bg-stone-100 text-stone-700"}`}>{ordering.isSoldOut ? label("全攤售完") : label("可供應")}</span>
          {ordering.qrCode ? <span className="rounded-md bg-stone-100 px-2 py-1 text-stone-700">QR {label(qrLabels[ordering.qrCode.state])}</span> : null}
        </div>

        <button
          ref={catalogTriggerRef}
          type="button"
          aria-haspopup="dialog"
          onClick={() => setCatalogDialogStallId(stall.id)}
          className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-stone-900 px-4 text-sm font-semibold text-white md:hidden"
        >
          <Package className="h-5 w-5" />
          {label("攤位商品設定")}
        </button>

        <div data-testid="merchant-ordering-management">
          {orderUrl ? (
          <div data-testid="merchant-ordering-qr" className="mx-auto mt-5 w-full max-w-sm md:mx-0">
            <div className="mx-auto max-w-sm rounded-lg border border-stone-200 bg-white p-4"><QRCodeSVG aria-labelledby="merchant-ordering-qr-caption" data-testid="merchant-ordering-qr-code" value={orderUrl} size={240} className="h-auto w-full" /></div>
            <p id="merchant-ordering-qr-caption" className="mt-3 text-sm font-medium">{label("顧客點餐 QR Code · v")}{ordering.qrCode?.tokenVersion}</p>
            <p className="mt-1 break-all text-xs text-stone-500">{orderUrl}</p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <Link aria-label={label("A4 印刷版")} href={`/merchant/stalls/${stall.id}/qr-print?target=stall&paper=A4`} className="inline-flex min-h-14 items-center justify-center gap-2 rounded-md border border-teal-300 bg-white px-3 text-sm font-semibold text-teal-900"><FileDown className="h-4 w-4 shrink-0" /><span className="text-center leading-tight"><span className="block">A4</span><span className="block">{label("印刷版")}</span></span></Link>
              <Link aria-label={label("A5 印刷版")} href={`/merchant/stalls/${stall.id}/qr-print?target=stall&paper=A5`} className="inline-flex min-h-14 items-center justify-center gap-2 rounded-md bg-teal-800 px-3 text-sm font-semibold text-white"><FileDown className="h-4 w-4 shrink-0" /><span className="text-center leading-tight"><span className="block">A5</span><span className="block">{label("印刷版")}</span></span></Link>
              <Link aria-label={label("A6 印刷版")} href={`/merchant/stalls/${stall.id}/qr-print?target=stall&paper=A6`} className="inline-flex min-h-14 items-center justify-center gap-2 rounded-md border border-teal-300 bg-white px-3 text-sm font-semibold text-teal-900"><FileDown className="h-4 w-4 shrink-0" /><span className="text-center leading-tight"><span className="block">A6</span><span className="block">{label("印刷版")}</span></span></Link>
            </div>
          </div>
          ) : <p className="mt-5 text-sm text-red-700">{label("目前沒有可用的 QR Code，請執行輪替以建立新 QR。")}</p>}

          <div data-testid="merchant-ordering-actions" className="mt-5 min-w-0">
          <section aria-labelledby="public-menu-link-title" className="rounded-lg border border-teal-200 bg-teal-50 p-4">
          <h2 id="public-menu-link-title" className="font-semibold text-teal-950">{label("統一公開連結")}</h2>
          <p className="mt-1 text-xs leading-5 text-teal-900">{label("可貼到 LINE、Google 商家或社群平台；顧客可在同一頁查看線上 Menu、選擇外帶自取或外送。")}</p>
          <p className="mt-3 break-all rounded-md bg-white px-3 py-2 text-xs text-stone-600">{label("永久路徑：")}{publicStorefrontPath}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <a href={publicStorefrontPath} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-teal-300 bg-white px-3 text-sm font-semibold text-teal-900"><ExternalLink className="h-4 w-4" />{label("開啟公開頁")}</a>
            <button type="button" onClick={() => void copyPublicStorefrontUrl()} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-teal-800 px-3 text-sm font-semibold text-white"><Copy className="h-4 w-4" />{label("複製連結")}</button>
          </div>
          {menuLinkMessage ? <p role="status" className="mt-2 text-xs font-medium text-teal-900">{menuLinkMessage}</p> : null}
        </section>

        <div className="mt-5 grid grid-cols-2 gap-2">
          {ordering.orderingState === "PAUSED" ? (
            <button type="button" disabled={isSaving} onClick={() => void runControl("RESUME")} className="inline-flex items-center justify-center gap-2 rounded-md border border-stone-300 px-3 py-2 text-sm font-semibold"><Play className="h-4 w-4" />{label("恢復")}</button>
          ) : (
            <button type="button" disabled={isSaving} onClick={() => void runControl("PAUSE")} className="inline-flex items-center justify-center gap-2 rounded-md border border-stone-300 px-3 py-2 text-sm font-semibold"><Pause className="h-4 w-4" />{label("暫停")}</button>
          )}
          {ordering.orderingState === "CLOSED" ? (
            <button type="button" disabled={isSaving} onClick={() => void runControl("OPEN")} className="inline-flex items-center justify-center gap-2 rounded-md border border-stone-300 px-3 py-2 text-sm font-semibold"><Play className="h-4 w-4" />{label("開放")}</button>
          ) : (
            <button type="button" disabled={isSaving} onClick={() => void runControl("CLOSE")} className="inline-flex items-center justify-center gap-2 rounded-md border border-stone-300 px-3 py-2 text-sm font-semibold"><CircleStop className="h-4 w-4" />{label("關閉")}</button>
          )}
          <button type="button" disabled={isSaving} onClick={() => void runControl(ordering.isSoldOut ? "MARK_AVAILABLE" : "MARK_SOLD_OUT")} className="inline-flex items-center justify-center gap-2 rounded-md border border-stone-300 px-3 py-2 text-sm font-semibold">
            {ordering.isSoldOut ? <PackageCheck className="h-4 w-4" /> : <PackageX className="h-4 w-4" />}{ordering.isSoldOut ? label("恢復供應") : label("全攤售完")}
          </button>
          <button type="button" disabled={isSaving} onClick={() => void runControl("ROTATE_QR")} className="inline-flex items-center justify-center gap-2 rounded-md border border-stone-300 px-3 py-2 text-sm font-semibold"><RotateCw className="h-4 w-4" />{label("輪替 QR")}</button>
          <button type="button" disabled={isSaving || !ordering.qrCode || ordering.qrCode.state === "REVOKED"} onClick={() => void runControl("REVOKE_QR")} className="col-span-2 inline-flex items-center justify-center gap-2 rounded-md border border-red-300 px-3 py-2 text-sm font-semibold text-red-800 disabled:opacity-40"><Ban className="h-4 w-4" />{label("撤銷目前 QR")}</button>
        </div>
        <Link href={`/merchant/${stall.slug}/reports`} className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-teal-800"><BarChart3 className="h-4 w-4" />{label("查看每日報表")}</Link>
          {sharedCatalogUrl ? <Link href={sharedCatalogUrl} className="mt-3 flex items-center gap-2 text-sm font-semibold text-teal-800"><Package className="h-4 w-4" />{label("管理共用商品主檔")}</Link> : null}
          </div>
        </div>
      </aside>

      <div className={`${catalogDialogOpen ? "max-md:safe-area-frame fixed inset-0 z-50 flex items-stretch bg-black/50 p-3 sm:p-6" : "hidden"} min-h-0 md:static md:z-auto md:block md:h-full md:bg-transparent md:p-0`}>
        <section
          ref={catalogPaneRef}
          role={catalogDialogOpen && compactCatalog ? "dialog" : undefined}
          aria-modal={catalogDialogOpen && compactCatalog ? true : undefined}
          aria-labelledby={catalogDialogOpen && compactCatalog ? "stall-product-dialog-title" : undefined}
          className="flex max-h-full w-full flex-col overflow-hidden rounded-lg bg-white shadow-xl md:h-full md:max-h-none md:rounded-none md:bg-transparent md:shadow-none"
        >
          <div className="flex items-center justify-between gap-3 border-b border-stone-200 px-4 py-3 md:hidden">
            <h2 id="stall-product-dialog-title" className="text-lg font-semibold">{label("攤位商品設定")}</h2>
            <button ref={catalogCloseRef} type="button" title={label("關閉")} aria-label={label("關閉")} onClick={closeCatalogDialog} className="grid h-11 w-11 shrink-0 place-items-center rounded-md border border-stone-300">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 md:h-full md:p-0 md:pl-1 md:pr-3">
            {message ? <p role="alert" className="mb-4 text-sm text-red-700">{message}</p> : null}
            <StallCatalogSettings key={stall.id} stallId={stall.id} currency={stall.currency} initialProducts={products} sourceStalls={sourceStalls} />
          </div>
        </section>
      </div>
    </main>
  );
}
