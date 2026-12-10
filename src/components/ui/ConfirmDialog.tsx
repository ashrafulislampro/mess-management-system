"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  open: boolean;
  title: string;
  message?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** true হলে নিশ্চিত করার বাটন লাল হবে */
  danger?: boolean;
  /** দিলে একটি লেখার ঘর (কারণ) দেখাবে এবং onConfirm-এ তা পাঠাবে */
  reasonLabel?: string;
  reasonPlaceholder?: string;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
};

// খোলার সময় নতুন করে তৈরি হয়, তাই লেখার ঘর প্রতিবার ফাঁকা থেকে শুরু হয়
function Body({
  title, message, confirmLabel, cancelLabel, danger, reasonLabel, reasonPlaceholder, onConfirm, onCancel,
}: Omit<Props, "open">) {
  const [reason, setReason] = useState("");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onConfirm(reason.trim());
      }}
      className="p-6"
    >
      <h2 className="text-lg font-semibold">{title}</h2>
      {message && <div className="mt-2 text-sm text-slate-600">{message}</div>}

      {reasonLabel && (
        <label className="mt-4 block text-sm font-medium text-slate-700">
          {reasonLabel}
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            maxLength={200}
            autoFocus
            placeholder={reasonPlaceholder}
            className="mt-1 block w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </label>
      )}

      <div className="mt-6 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          {cancelLabel ?? "Cancel"}
        </button>
        <button
          type="submit"
          className={`rounded-lg px-4 py-2 text-sm font-semibold text-white ${
            danger ? "bg-red-600 hover:bg-red-700" : "bg-emerald-600 hover:bg-emerald-700"
          }`}
        >
          {confirmLabel ?? "OK"}
        </button>
      </div>
    </form>
  );
}

export default function ConfirmDialog({ open, ...rest }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  // নেটিভ <dialog>: Esc চাপলে বন্ধ, ফোকাস আটকে থাকে, পেছনের পেজ ক্লিক করা যায় না
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        rest.onCancel();
      }}
      onClick={(e) => {
        // ধূসর ব্যাকগ্রাউন্ডে ক্লিক করলে বন্ধ
        if (e.target === ref.current) rest.onCancel();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border-0 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-900/50"
    >
      {open && <Body {...rest} />}
    </dialog>
  );
}
