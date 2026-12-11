"use client";

import { useState } from "react";
import IssueDialog, { type IssueDialogProps } from "./IssueDialog";

type Props = Omit<IssueDialogProps, "open" | "onClose"> & {
  label?: string;
  /** "small" হলে সারির ভেতরের ছোট লিংক-ধাঁচের বাটন */
  variant?: "primary" | "outline" | "small";
};

export default function ReportIssueButton({ label = "⚠ সমস্যা জানান", variant = "outline", ...dialog }: Props) {
  const [open, setOpen] = useState(false);

  const cls =
    variant === "primary"
      ? "rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
      : variant === "small"
      ? "text-sm font-medium text-amber-700 hover:underline"
      : "rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-800 hover:bg-amber-100";

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cls}>
        {label}
      </button>
      <IssueDialog open={open} onClose={() => setOpen(false)} {...dialog} />
    </>
  );
}
