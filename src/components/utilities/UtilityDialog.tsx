"use client";

import { useState, useTransition } from "react";
import Modal from "@/components/ui/Modal";
import { addUtilityAction, updateUtilityAction } from "@/actions/utility.actions";
import { inputClass, labelClass } from "@/components/forms/AuthShell";
import { actionErrorMessage } from "@/lib/client-error";

export type UtilityInitial = { id: string; title: string; amount: number; note: string | null };

type Props = {
  open: boolean;
  onClose: () => void;
  mode: "add" | "edit";
  year: number;
  month: number;
  initial?: UtilityInitial;
};

const SUGGESTIONS = ["Gas (গ্যাস)", "Maid (বুয়া)", "Internet (ইন্টারনেট)", "Electricity (বিদ্যুৎ)", "Water (পানি)", "Dish/WiFi router", "অন্যান্য"];

function Body({ onClose, mode, year, month, initial }: Omit<Props, "open">) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const value = Number(amount);
    if (!amount.trim() || !Number.isFinite(value) || value <= 0) {
      setError("সঠিক পরিমাণ লিখুন");
      return;
    }
    startTransition(async () => {
      try {
        const payload = { year, month, title: title.trim(), amount: value, note: note.trim() || undefined };
        const res = mode === "add" ? await addUtilityAction(payload) : await updateUtilityAction(initial!.id, payload);
        if (res.error) setError(res.error);
        else onClose();
      } catch (err) {
        setError(actionErrorMessage(err));
      }
    });
  }

  return (
    <form onSubmit={submit} className="p-6">
      <h2 className="text-lg font-semibold">{mode === "add" ? "ইউটিলিটি বিল যোগ করুন" : "ইউটিলিটি বিল সম্পাদনা"}</h2>
      {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="mt-4 space-y-4">
        <div>
          <label htmlFor="ut-title" className={labelClass}>বিলের নাম</label>
          <input id="ut-title" list="ut-suggestions" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={60} autoFocus placeholder="যেমন: Gas" className={inputClass} />
          <datalist id="ut-suggestions">
            {SUGGESTIONS.map((s) => <option key={s} value={s} />)}
          </datalist>
        </div>
        <div>
          <label htmlFor="ut-amount" className={labelClass}>পরিমাণ (৳)</label>
          <input id="ut-amount" type="number" inputMode="decimal" min="1" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required placeholder="যেমন: 1050" className={inputClass} />
        </div>
        <div>
          <label htmlFor="ut-note" className={labelClass}>নোট (ঐচ্ছিক)</label>
          <input id="ut-note" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="যেমন: ২টি সিলিন্ডার" className={inputClass} />
        </div>
      </div>

      <div className="mt-6 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
          বাতিল
        </button>
        <button type="submit" disabled={pending} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
          {pending ? "অপেক্ষা করুন..." : "সংরক্ষণ"}
        </button>
      </div>
    </form>
  );
}

export default function UtilityDialog({ open, ...rest }: Props) {
  return (
    <Modal open={open} onClose={rest.onClose}>
      <Body {...rest} />
    </Modal>
  );
}
