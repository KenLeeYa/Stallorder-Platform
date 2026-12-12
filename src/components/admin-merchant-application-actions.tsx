"use client";

import { useId, useRef, useLayoutEffect, useState } from "react";
import { ExperienceDialog } from "./experience-dialog";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useOperationsAuthority } from "@/components/operations-query-provider";
import { readQueryOptions, operationsKey } from "@/lib/operations-query";
import { applicationDetailResultSchema } from "@/lib/operations-read-contract";
import { csrfHeaders } from "@/lib/csrf-client";
import { getAdminApiError, type AdminMessageKey } from "@/lib/messages/admin";
import { useAdminLocale } from "@/lib/messages/admin-client";

type Reviewer = { id: string; displayName: string };

export function AdminMerchantApplicationActions({ applicationId, status, reviewers }: { applicationId: string; status: string; reviewers: Reviewer[] }) {
  const { locale, m } = useAdminLocale();
  const router = useRouter();
  const authority = useOperationsAuthority();
  const client = useQueryClient();
  const live = useRef(true);
  useLayoutEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  async function refreshCase() {
    await client.fetchQuery({ ...readQueryOptions(authority.scope, 'merchant-application-detail', { applicationId }, '/api/admin/merchant-applications/'+applicationId, applicationDetailResultSchema, authority), staleTime: 0 });
    router.refresh();
  }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reviewerId, setReviewerId] = useState(reviewers[0]?.id ?? "");
  const [riskLevel, setRiskLevel] = useState("HIGH");
  const isTerminal = ["APPROVED", "REJECTED", "WITHDRAWN", "EXPIRED"].includes(status);

  async function run(command: Record<string, unknown>, success: AdminMessageKey) {
    const captured = authority.capture();
    const current = () => live.current && captured();
    setBusy(true); setError(''); setNotice('');
    try {
      const response = await fetch('/api/admin/merchant-applications/'+applicationId, { method: 'PATCH', headers: csrfHeaders(), body: JSON.stringify(command) });
      const result = await response.json().catch(() => ({}));
      if (!current()) return false;
      if ([401,403,404].includes(response.status)) { authority.deny(); return false; }
      if (!response.ok) { setError(getAdminApiError(locale,result)); if (response.status === 409) await refreshCase(); return false; }
      await client.invalidateQueries({ queryKey: operationsKey(authority.scope,'merchant-applications',{}).slice(0,-1) });
      if (!current()) return false;
      setNotice(m(success)); router.refresh();
      return true;
    } catch {
      if (!current()) return false;
      setError(locale === 'zh-TW' ? '操作結果待確認；正在重新讀取此申請，請先核對最新狀態再決定是否重試。' : 'Outcome is uncertain. Reloading this case; check its current status before retrying.');
      try { await refreshCase(); } catch { /* The visible uncertainty stays until an authoritative read succeeds. */ }
      return false;
    } finally { if (current()) setBusy(false); }
  }

  return <section className="space-y-4">
    {error ? <p role="alert" className="border-l-4 border-red-600 bg-red-50 px-4 py-3 text-sm text-red-900">{error}</p> : null}
    {notice ? <p role="status" className="border-l-4 border-teal-600 bg-teal-50 px-4 py-3 text-sm text-teal-900">{notice}</p> : null}
    {status === "WITHDRAWN" ? <section className="border-l-4 border-stone-500 bg-stone-50 px-4 py-3"><h3 className="font-semibold text-stone-900">{m("This case is closed")}</h3><p className="mt-1 text-sm text-stone-700">{m("A withdrawn case is not reopened. The applicant can create a new application from prior data; follow its new number in application history. This case remains for internal records and risk control.")}</p></section> : null}
    <details className="border-y border-stone-200 py-4" open>
      <summary className="min-h-12 cursor-pointer font-semibold">{m(isTerminal ? "Internal record" : "Assignment and internal record")}</summary>
      {!isTerminal ? <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
        <select aria-label={m("Reviewer")} value={reviewerId} onChange={(event) => setReviewerId(event.target.value)} className="min-h-12 border border-stone-300 bg-white px-3">
          {reviewers.map((reviewer) => <option key={reviewer.id} value={reviewer.id}>{reviewer.displayName}</option>)}
        </select>
        <button type="button" disabled={busy || !reviewerId} onClick={() => void run({ action: "ASSIGN_REVIEWER", reviewerProfileId: reviewerId }, "Reviewer updated.")} className="min-h-12 bg-stone-900 px-4 text-sm font-semibold text-white disabled:opacity-50">{m("Assign reviewer")}</button>
      </div> : null}
      <ReviewNoteAction action="Save internal note" label="Internal note" placeholder="Internal review note, hidden from the applicant" maxLength={2000} busy={busy}
        submit={note => run({ action: "ADD_INTERNAL_NOTE", internalReviewNote: note }, "Internal note saved.")} />
    </details>
    {status === "PENDING_REVIEW" ? <details className="border-b border-stone-200 pb-4">
      <summary className="cursor-pointer font-semibold">{m("Request information or approve")}</summary>
      <ReviewNoteAction action="Request information" label="This note is shown to the applicant when requesting information" maxLength={1000} busy={busy} buttonClass="border border-amber-400 text-amber-900"
        submit={note => run({ action: "REQUEST_INFO", publicReviewNote: note }, "Information requested from applicant.")} />
      <ReviewNoteAction action="Approve and create Trial" label="Approval note (internal, optional)" maxLength={1000} optional busy={busy} buttonClass="bg-teal-700 text-white"
        consequence="Approval creates a Trial workspace while QR and the stall remain disabled. Approve?"
        submit={note => run({ action: "APPROVE", internalReviewNote: note || null }, "Application approved and controlled Trial created.")} />
    </details> : null}
    {status === "PENDING_REVIEW" ? <details className="border-b border-stone-200 pb-4">
      <summary className="cursor-pointer font-semibold text-red-800">{m("Reject or close application")}</summary>
      <ReviewNoteAction action="Reject application" label="The rejection reason is shown to the applicant" maxLength={1000} busy={busy} buttonClass="bg-red-700 text-white"
        consequence="Rejection ends this case and sends the reason below to the applicant in an in-app notification."
        submit={note => run({ action: "REJECT", publicReviewNote: note, reapplicationAllowed: false }, "Application rejected.")} />
      <ReviewNoteAction action="Platform withdrawal" label="Withdrawal note (internal, optional)" maxLength={1000} optional busy={busy} buttonClass="border border-red-300 text-red-800"
        consequence="Closing this case notifies the applicant that their application has ended. The note below stays internal."
        submit={note => run({ action: "WITHDRAW", internalReviewNote: note || null }, "Application closed.")} />
    </details> : null}
    <details className="border-b border-stone-200 pb-4">
      <summary className="cursor-pointer font-semibold">{m("Risk and source control")}</summary>
      <select aria-label={m("Risk")} value={riskLevel} onChange={(event) => setRiskLevel(event.target.value)} className="mt-4 min-h-12 border border-stone-300 bg-white px-3">
        {["LOW", "MEDIUM", "HIGH", "BLOCKED"].map((risk) => <option key={risk} value={risk}>{m(risk === "LOW" ? "Low" : risk === "MEDIUM" ? "Medium" : risk === "HIGH" ? "High" : "Blocked")}</option>)}
      </select>
      <ReviewNoteAction action="Update risk" label="Risk assessment reason (internal)" maxLength={500} busy={busy}
        submit={note => run({ action: "MARK_RISK", riskLevel, reason: note }, "Risk status updated.")} />
      <ReviewNoteAction action="Block application source" label="Reason for blocking this source (internal)" maxLength={500} busy={busy} buttonClass="border border-red-300 text-red-800"
        consequence="Blocking prevents the same IP hash or session source from applying again. Continue?"
        submit={note => run({ action: "BLOCK_SOURCE", reason: note }, "Application source blocked.")} />
    </details>
    {status === "REJECTED" ? <button type="button" disabled={busy} onClick={() => void run({ action: "ALLOW_REAPPLICATION" }, "Reapplication allowed.")} className="min-h-12 border border-stone-300 px-4 text-sm font-semibold disabled:opacity-50">{m("Allow reapplication")}</button> : null}
  </section>;
}

function ReviewNoteAction({
  action, label, placeholder, maxLength, optional = false, busy, consequence,
  buttonClass = "border border-stone-300", submit,
}: {
  action: AdminMessageKey;
  label: AdminMessageKey;
  placeholder?: AdminMessageKey;
  maxLength: number;
  optional?: boolean;
  busy: boolean;
  consequence?: AdminMessageKey;
  buttonClass?: string;
  submit: (text: string) => Promise<boolean>;
}) {
  const { m } = useAdminLocale();
  const [draft, setDraft] = useState("");
  const [confirming, setConfirming] = useState(false);
  const fieldId = useId();
  const descriptionId = fieldId + "-description";
  const text = optional ? draft.trim() : draft;
  const disabled = busy || (!optional && draft.trim().length < 3);

  async function submitDraft() {
    if (disabled) return;
    if (await submit(text)) setDraft("");
    setConfirming(false);
  }

  return <div className="mt-4 space-y-2">
    <label htmlFor={fieldId} className="block text-sm font-medium text-stone-800">{m(label)}</label>
    <textarea id={fieldId} value={draft} onChange={event => setDraft(event.target.value)} readOnly={busy}
      rows={3} maxLength={maxLength} placeholder={placeholder && m(placeholder)}
      className="block w-full border border-stone-300 p-3 text-sm" />
    <button type="button" aria-haspopup={consequence ? "dialog" : undefined} aria-disabled={disabled} disabled={!consequence && disabled}
      onClick={event => {
        if (disabled) return;
        if (consequence) {
          event.currentTarget.focus();
          setConfirming(true);
        } else {
          void submitDraft();
        }
      }}
      className={`min-h-12 px-4 text-sm font-semibold aria-disabled:opacity-50 ${buttonClass}`}>
      {m(action)}
    </button>
    {consequence && <ExperienceDialog open={confirming} onClose={() => setConfirming(false)}
      title={m(action)} closeLabel={m("Close confirmation")} descriptionId={descriptionId}>
      <div id={descriptionId} className="space-y-3 text-sm text-stone-800">
        <p>{m(consequence)}</p>
        <p className="font-medium">{m(label)}</p>
        <p className="whitespace-pre-wrap break-words border-l-4 border-stone-300 bg-stone-50 p-3">{text || m("(no text)")}</p>
      </div>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={() => setConfirming(false)} className="min-h-12 border border-stone-300 px-4 text-sm font-semibold">{m("Cancel change")}</button>
        <button type="button" disabled={disabled} onClick={() => void submitDraft()}
          className={`min-h-12 px-4 text-sm font-semibold disabled:opacity-50 ${buttonClass}`}>{m(action)}</button>
      </div>
    </ExperienceDialog>}
  </div>;
}
