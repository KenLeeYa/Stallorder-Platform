"use client";

import { Clock3, LocateFixed, LoaderCircle, WalletCards, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { EmployeeAttendanceData } from "@/components/employee-attendance";
import { closedCashShiftMessage, resolveStaffStartStep, type StaffStartStep } from "@/components/staff-start-reminder-state";
import { readApiJson } from "@/lib/api-response";
import { attendanceRiskLabel, collectBestPosition } from "@/lib/attendance-client";
import { csrfHeaders } from "@/lib/csrf-client";

type AttendanceEvent = {
  decision: string;
  riskCodes: string[];
};

type CashShiftPayload = {
  state: { openShift: { id: string } | null };
  permissions: { canManage: boolean };
  error?: string;
};

export function useStaffCashShift(stallSlug: string, canView: boolean) {
  const [data, setData] = useState<CashShiftPayload | null>(null);
  const revision = useRef(0);
  const refresh = useCallback(async () => {
    if (!canView) return;
    const request = ++revision.current;
    let next: CashShiftPayload | null = null;
    try {
      const response = await fetch(`/api/stalls/${encodeURIComponent(stallSlug)}/cash-shifts`, { cache: "no-store" });
      if (response.ok) {
        const payload = await readApiJson<CashShiftPayload>(response, "目前無法讀取現金開班狀態。");
        if (payload?.state && "openShift" in payload.state && typeof payload.permissions?.canManage === "boolean") next = payload;
      }
    } catch {
      // Offline or unreadable shift state leaves the checkout decision to the server.
    }
    if (revision.current === request) setData(next);
  }, [canView, stallSlug]);

  useEffect(() => {
    void refresh();
    const onOffline = () => {
      revision.current += 1;
      setData(null);
    };
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", refresh);
    const onVisible = () => { if (!document.hidden) void refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("stallorder:cash-payment-completed", refresh);
    return () => {
      revision.current += 1;
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("stallorder:cash-payment-completed", refresh);
    };
  }, [refresh]);

  function opened(payload: CashShiftPayload) {
    revision.current += 1;
    setData(payload);
  }
  return { data, opened, refresh };
}

const bannerClass = "mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-amber-950 print:hidden";
const actionClass = "min-h-11 rounded-md bg-teal-800 px-4 font-semibold text-white";

export function StaffStartReminder({ stallSlug, canUseAttendance, cashShift }: {
  stallSlug: string;
  canUseAttendance: boolean;
  cashShift: ReturnType<typeof useStaffCashShift>;
}) {
  const [attendance, setAttendance] = useState<EmployeeAttendanceData | null>(null);
  const [attendanceReceipt, setAttendanceReceipt] = useState("");
  const [rotatingCode, setRotatingCode] = useState("");
  const [openingAmount, setOpeningAmount] = useState("");
  const [openingNote, setOpeningNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [dialog, setDialog] = useState<StaffStartStep>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const loadAttendance = useCallback(async () => {
    if (!canUseAttendance) return null;
    const response = await fetch(`/api/stalls/${encodeURIComponent(stallSlug)}/attendance`, {
      cache: "no-store",
    });
    if (!response.ok) return null;
    return readApiJson<EmployeeAttendanceData>(response, "目前無法讀取打卡狀態。");
  }, [canUseAttendance, stallSlug]);

  useEffect(() => {
    let active = true;
    void loadAttendance().then(next => { if (active) setAttendance(next); }).catch(() => undefined);
    return () => { active = false; };
  }, [loadAttendance]);

  const needsCash = cashShift.data?.state.openShift === null;
  const canManage = cashShift.data?.permissions.canManage === true;
  const firstStep = resolveStaffStartStep({
    attendanceAvailable: attendance !== null,
    attendanceState: attendance?.state ?? null,
    attendanceHandled: Boolean(attendanceReceipt),
    cashShiftAvailable: canManage,
    hasOpenCashShift: Boolean(cashShift.data?.state.openShift),
  });

  useEffect(() => {
    if (!dialog) return;
    const node = dialogRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    node?.showModal();
    node?.focus();
    return () => {
      node?.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [dialog]);

  function closeDialog() {
    dialogRef.current?.close();
    setDialog(null);
    trigger.current?.focus();
  }

  function show(step: Exclude<StaffStartStep, null>, button: HTMLButtonElement) {
    trigger.current = button;
    setMessage("");
    setDialog(step);
  }

  async function clockIn() {
    if (busy || !attendance) return;
    setBusy(true);
    setMessage("正在取得定位並由伺服器驗證…");
    try {
      const position = await collectBestPosition();
      const response = await fetch(`/api/stalls/${encodeURIComponent(stallSlug)}/attendance`, {
        method: "POST",
        headers: csrfHeaders(),
        body: JSON.stringify({
          eventType: "CLOCK_IN",
          challengeToken: attendance.challenge.token,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracyMeters: position.coords.accuracy,
          capturedAt: new Date(position.timestamp).toISOString(),
          rotatingCode: attendance.policy.requireRotatingCode ? rotatingCode : undefined,
          clientPlatform: "WEB",
        }),
      });
      const payload = await readApiJson<{ event?: AttendanceEvent; error?: string }>(response, "上班打卡失敗。");
      if (!payload.event) throw new Error(payload.error ?? "上班打卡失敗。");
      if (payload.event.decision === "REJECTED") {
        throw new Error(`打卡已阻擋：${payload.event.riskCodes.map(attendanceRiskLabel).join("、") || payload.error || "驗證未通過"}`);
      }
      setAttendanceReceipt(payload.event.decision === "ACCEPTED" ? "打卡成功。" : "打卡已送交主管覆核。");
      setDialog(null);
      setRotatingCode("");
      setMessage("");
      const refreshed = await loadAttendance().catch(() => null);
      if (refreshed) setAttendance(refreshed);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "上班打卡失敗。");
      const refreshed = await loadAttendance().catch(() => null);
      if (refreshed) setAttendance(refreshed);
    } finally {
      setBusy(false);
    }
  }

  async function openCashShift() {
    if (busy || !needsCash || !canManage) return;
    const amount = Number(openingAmount);
    if (!Number.isInteger(amount) || amount < 0) {
      setMessage("請輸入大於或等於 0 的開班備用金。");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/stalls/${encodeURIComponent(stallSlug)}/cash-shifts`, {
        method: "POST",
        headers: csrfHeaders(),
        body: JSON.stringify({
          operation: "OPEN",
          openingAmount: amount,
          note: openingNote.trim() || null,
        }),
      });
      const payload = await readApiJson<CashShiftPayload>(response, "現金開班失敗。");
      if (!response.ok || !payload.state.openShift) {
        throw new Error(payload.error ?? "現金開班失敗。");
      }
      cashShift.opened(payload);
      setDialog(null);
      setMessage("");
      setOpeningAmount("");
      setOpeningNote("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "現金開班失敗。");
      await cashShift.refresh();
    } finally {
      setBusy(false);
    }
  }

  const attendanceStep = dialog === "ATTENDANCE";
  return <>
    {firstStep === "ATTENDANCE" ? <div role="status" className={bannerClass}>
      <span>尚未打卡，上班前請先打卡。</span>
      <button type="button" aria-haspopup="dialog" className={actionClass} onClick={event => show("ATTENDANCE", event.currentTarget)}>打卡</button>
    </div> : null}
    {needsCash ? <div role="status" className={bannerClass}>
      <span>{closedCashShiftMessage(canManage)}</span>
      {canManage ? <button type="button" aria-haspopup="dialog" className={actionClass} onClick={event => show("CASH_SHIFT", event.currentTarget)}>開始開班</button> : null}
    </div> : null}
    {!dialog && attendanceReceipt ? <p role="status" className="mt-2 text-sm">{attendanceReceipt}</p> : null}
    {dialog ? createPortal(
      <dialog ref={dialogRef} role="dialog" tabIndex={-1} aria-modal="true" aria-labelledby="staff-start-reminder-title"
        onCancel={event => { event.preventDefault(); if (!busy) closeDialog(); }}
        className="fixed inset-0 m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-2xl bg-white p-5 text-stone-950 shadow-2xl backdrop:bg-black/60 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-teal-800">上班前確認</p>
            <h2 id="staff-start-reminder-title" className="mt-1 text-2xl font-bold">
              {attendanceStep ? "上班打卡" : "現金開班"}
            </h2>
          </div>
          <button type="button" disabled={busy} onClick={closeDialog} aria-label="稍後處理" title="稍後處理" className="grid h-11 w-11 shrink-0 place-items-center rounded-md border border-stone-300 disabled:opacity-50"><X className="h-5 w-5" /></button>
        </div>
        {firstStep === "ATTENDANCE" && needsCash && canManage ? (
          <p className="mt-4 text-sm text-stone-700">建議先完成上班打卡，再開啟現金班次。</p>
        ) : null}

        {message ? <p role="status" aria-live="polite" className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm font-semibold leading-6 text-amber-950">{message}</p> : null}

        {attendanceStep && attendance ? (
          <div className="mt-5">
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-4 text-sm leading-6 text-stone-700"><Clock3 className="mb-2 h-6 w-6 text-teal-700" />系統只會在您按下打卡時取得定位。</div>
            {attendance.policy.requireRotatingCode ? <label className="mt-4 grid gap-2 text-sm font-semibold">店內動態驗證碼<input type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={6} value={rotatingCode} onChange={(event) => setRotatingCode(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6 位數驗證碼" className="h-14 rounded-md border border-stone-300 px-4 text-center font-mono text-2xl tracking-[0.2em]" /></label> : null}
            <button type="button" disabled={busy || (attendance.policy.requireRotatingCode && rotatingCode.length !== 6)} onClick={() => void clockIn()} className="mt-5 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-lg bg-teal-800 px-5 text-lg font-bold text-white disabled:opacity-50">{busy ? <LoaderCircle className="h-6 w-6 animate-spin" /> : <LocateFixed className="h-6 w-6" />}上班打卡</button>
          </div>
        ) : (
          <form onSubmit={(event) => { event.preventDefault(); void openCashShift(); }} className="mt-5 grid gap-4">
            <label className="grid gap-2 text-sm font-semibold">開班備用金（元）<input aria-describedby="staff-opening-amount-hint" type="text" inputMode="numeric" pattern="[0-9]{0,9}" maxLength={9} value={openingAmount} onChange={(event) => setOpeningAmount(event.target.value.replace(/\D/g, "").slice(0, 9))} placeholder="請輸入金額" className="h-14 rounded-md border border-stone-300 px-4 text-lg" /></label>
            <p id="staff-opening-amount-hint" className="text-sm text-stone-600">沒有備用金請填 0</p>
            <label className="grid gap-2 text-sm font-semibold">備註（選填）<input type="text" maxLength={500} value={openingNote} onChange={(event) => setOpeningNote(event.target.value)} className="h-14 rounded-md border border-stone-300 px-4 text-lg" /></label>
            <button type="submit" disabled={busy || !needsCash || !canManage || openingAmount === ""} className="inline-flex min-h-14 items-center justify-center gap-2 rounded-lg bg-teal-800 px-5 text-lg font-bold text-white disabled:opacity-50">{busy ? <LoaderCircle className="h-6 w-6 animate-spin" /> : <WalletCards className="h-6 w-6" />}開始現金班次</button>
          </form>
        )}
        <button type="button" disabled={busy} onClick={closeDialog} className="mt-4 min-h-12 w-full rounded-lg border border-stone-300 px-4 font-semibold text-stone-700 disabled:opacity-50">稍後處理</button>
      </dialog>,
      document.body,
    ) : null}
  </>;
}
