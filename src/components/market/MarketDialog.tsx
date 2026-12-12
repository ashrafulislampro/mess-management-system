"use client";

import { useState, useTransition } from "react";
import Modal from "@/components/ui/Modal";
import { addMarketAction, updateMarketAction } from "@/actions/market.actions";
import { inputClass, labelClass } from "@/components/forms/AuthShell";
import { actionErrorMessage } from "@/lib/client-error";

export type MarketInitial = {
  id: string;
  shopperId: string | null;
  date: string; // YYYY-MM-DD
  amount: number;
  description: string | null;
};

type Props = {
  open: boolean;
  onClose: () => void;
  mode: "add" | "edit";
  members: { id: string; name: string }[];
  initial?: MarketInitial;
  defaultShopperId?: string;
  defaultDate: string;
  minDate: string;
  maxDate: string;
};

function Body({ onClose, mode, members, initial, defaultShopperId, defaultDate, minDate, maxDate }: Omit<Props, "open">) {
  const [shopperId, setShopperId] = useState(initial ? initial.shopperId ?? "" : defaultShopperId ?? "");
  const [date, setDate] = useState(initial?.date ?? defaultDate);
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [description, setDescription] = useState(initial?.description ?? "");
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
        const payload = {
          date,
          shopperId: shopperId || undefined,
          description: description.trim() || undefined,
          amount: value,
        };
        const res =
          mode === "add" ? await addMarketAction(payload) : await updateMarketAction(initial!.id, payload);
        if (res.error) setError(res.error);
        else onClose();
      } catch (err) {
        setError(actionErrorMessage(err));
      }
    });
  }

  return (
    <form onSubmit={submit} className="p-6">
      <h2 className="text-lg font-semibold">{mode === "add" ? "বাজারের খরচ যোগ করুন" : "বাজারের এন্ট্রি সম্পাদনা"}</h2>
      {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="mt-4 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="mk-date" className={labelClass}>তারিখ</label>
            <input id="mk-date" type="date" value={date} min={minDate} max={maxDate} required onChange={(e) => setDate(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label htmlFor="mk-amount" className={labelClass}>মোট খরচ (৳)</label>
            <input id="mk-amount" type="number" inputMode="decimal" min="1" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required autoFocus placeholder="যেমন: 1250" className={inputClass} />
          </div>
        </div>
        <div>
          <label htmlFor="mk-shopper" className={labelClass}>কে বাজার করেছে</label>
          <select id="mk-shopper" value={shopperId} onChange={(e) => setShopperId(e.target.value)} className={inputClass}>
            <option value="">— নির্দিষ্ট নয় —</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="mk-desc" className={labelClass}>কী কেনা হয়েছে (ঐচ্ছিক)</label>
          <input id="mk-desc" value={description} maxLength={200} onChange={(e) => setDescription(e.target.value)} placeholder="যেমন: মাছ, সবজি, ডিম" className={inputClass} />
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

export default function MarketDialog({ open, ...rest }: Props) {
  return (
    <Modal open={open} onClose={rest.onClose}>
      <Body {...rest} />
    </Modal>
  );
}
