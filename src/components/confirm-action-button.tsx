"use client";

import { useEffect, useRef, useState, type ComponentPropsWithoutRef } from "react";
import { ExperienceDialog } from "@/components/experience-dialog";
import { useAppLocale } from "@/components/locale-provider";

type Props = Omit<ComponentPropsWithoutRef<"button">, "onClick" | "type"> & {
  confirmation?: string;
  actionLabel: string;
  onAction: () => void;
};

export function ConfirmActionButton({ confirmation, actionLabel, onAction, ...button }: Props) {
  const { t } = useAppLocale();
  const [open, setOpen] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) cancelRef.current?.focus();
  }, [open]);

  return (
    <>
      <button {...button} type="button" aria-haspopup={confirmation ? "dialog" : undefined} onClick={event => {
        if (!confirmation) return onAction();
        event.currentTarget.focus();
        setOpen(true);
      }} />
      {open && confirmation ? (
        <ExperienceDialog open title={confirmation} closeLabel={t("feedback.close")} onClose={() => setOpen(false)}>
          <div className="grid gap-3 sm:grid-cols-2">
            <button ref={cancelRef} type="button" onClick={() => setOpen(false)}
              className="min-h-14 rounded-lg border border-stone-400 px-4 py-3 text-lg font-semibold focus-visible:outline-2 focus-visible:outline-offset-2">
              {t("feedback.cancel")}
            </button>
            <button type="button" disabled={button.disabled} onClick={() => {
              setOpen(false);
              onAction();
            }} className="min-h-14 rounded-lg bg-teal-800 px-4 py-3 text-lg font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:opacity-50">
              {actionLabel}
            </button>
          </div>
        </ExperienceDialog>
      ) : null}
    </>
  );
}
