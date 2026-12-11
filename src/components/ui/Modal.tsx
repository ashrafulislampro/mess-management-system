"use client";

import { useEffect, useRef } from "react";

// নেটিভ <dialog>-ভিত্তিক modal: Esc বা ধূসর ব্যাকগ্রাউন্ডে ক্লিক করলে বন্ধ হয়।
// children শুধু খোলা অবস্থায় তৈরি হয়, তাই ভেতরের ফর্ম প্রতিবার নতুন করে শুরু হয়।
export default function Modal({
  open,
  onClose,
  children,
  maxWidth = "max-w-md",
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);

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
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={`m-auto w-[calc(100%-2rem)] ${maxWidth} rounded-2xl border-0 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-900/50`}
    >
      {open && children}
    </dialog>
  );
}
