"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { Button } from "./button";

const sizes = {
  sm: "max-w-sm",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
} as const;

const sectionTones = {
  neutral: "border-slate-200 bg-slate-50/70",
  accent: "border-primary/20 bg-primary/5",
} as const;

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  eyebrow?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: keyof typeof sizes;
  appearance?: "default" | "intranet";
}

export function Modal({
  open,
  onClose,
  title,
  description,
  eyebrow,
  children,
  footer,
  size = "md",
  appearance = "default",
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const intranet = appearance === "intranet";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onClose();
      }}
      className={`fixed inset-0 m-auto w-[calc(100%-2rem)] ${sizes[size]} rounded-3xl bg-white p-0 text-slate-900 backdrop:bg-slate-950/50 ${
        intranet
          ? "max-h-[94dvh] overflow-hidden border border-slate-200 shadow-2xl open:flex open:flex-col backdrop:backdrop-blur-sm"
          : "max-h-[90dvh] overflow-y-auto shadow-xl"
      }`}
    >
      <div
        className={`flex items-start justify-between gap-4 border-b border-slate-100 ${
          intranet
            ? "shrink-0 bg-linear-to-r from-primary/10 via-white to-secondary/10 px-4 py-4 sm:px-6 sm:py-5"
            : "px-6 py-4"
        }`}
      >
        <div>
          {eyebrow && (
            <p className="mb-1 text-xs font-bold tracking-[0.18em] text-primary uppercase">
              {eyebrow}
            </p>
          )}
          <h2
            id={titleId}
            className={
              intranet
                ? "text-xl font-bold text-slate-800 sm:text-2xl"
                : "text-lg font-semibold"
            }
          >
            {title}
          </h2>
          {description && (
            <p id={descriptionId} className="mt-1 text-sm text-slate-600">
              {description}
            </p>
          )}
        </div>
        <Button
          variant={intranet ? "outline" : "ghost"}
          iconOnly
          icon={<X />}
          aria-label="Fechar modal"
          onClick={onClose}
        />
      </div>
      <div
        className={
          intranet
            ? "min-h-0 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5"
            : "px-6 py-5"
        }
      >
        {children}
      </div>
      {footer && (
        <div
          className={`flex flex-wrap justify-end gap-2 border-t border-slate-100 py-4 ${
            intranet ? "shrink-0 px-4 sm:px-6" : "px-6"
          }`}
        >
          {footer}
        </div>
      )}
    </dialog>
  );
}

export function ModalSection({
  title,
  tone = "neutral",
  children,
}: {
  title?: string;
  tone?: keyof typeof sectionTones;
  children: ReactNode;
}) {
  return (
    <div
      className={`space-y-4 rounded-3xl border p-4 sm:p-5 ${sectionTones[tone]}`}
    >
      {title && (
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      )}
      {children}
    </div>
  );
}
