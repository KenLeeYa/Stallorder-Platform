"use client";

import { useEffect, useId, useRef } from "react";
import { ExperienceDialog } from "@/components/experience-dialog";
import { useAppLocale } from "@/components/locale-provider";

export function ConfirmDeleteDialog({ title, description, cancelLabel, deleteLabel, onCancel, onConfirm }: {
  title: string; description: string; cancelLabel: string; deleteLabel: string;
  onCancel: () => void; onConfirm: () => void;
}) {
  const { t } = useAppLocale();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const descriptionId = useId();

  useEffect(() => {
    const dialog = cancelRef.current?.closest("dialog");
    if (!dialog) return;
    cancelRef.current?.focus();
    dialog.setAttribute("aria-describedby", descriptionId);
    function dismissBackdrop(event: MouseEvent) {
      if (event.target !== dialog || !dialog) return;
      const { left, right, top, bottom } = dialog.getBoundingClientRect();
      if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) onCancel();
    }
    dialog.addEventListener("click", dismissBackdrop);
    return () => dialog.removeEventListener("click", dismissBackdrop);
  }, [descriptionId, onCancel]);

  return (
    <ExperienceDialog open title={title} closeLabel={t("feedback.close")} onClose={onCancel}>
      <p id={descriptionId} className="text-sm leading-6 text-stone-700">{description}</p>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button ref={cancelRef} type="button" onClick={onCancel} className="min-h-11 rounded-lg border border-stone-300 px-4 font-semibold">{cancelLabel}</button>
        <button type="button" onClick={onConfirm} className="min-h-11 rounded-lg bg-red-700 px-4 font-semibold text-white">{deleteLabel}</button>
      </div>
    </ExperienceDialog>
  );
}
