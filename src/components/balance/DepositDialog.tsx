"use client";

import { useState, useTransition } from "react";
import Modal from "@/components/ui/Modal";
import { addDepositAction, updateDepositAction } from "@/actions/deposit.actions";
import { inputClass, labelClass } from "@/components/forms/AuthShell";

export type DepositInitial = {
  id: string;
  membershipId: string;
  date: string; // YYYY-MM-DD
  amount: number;
  note: string | null;
};

type Props = {
  open: boolean;
  onClose: () => void;
  mode: "add" | "edit";
  members: { id: string; name: string }[];
  initial?: DepositInitial;
  /** নতুন জমা যোগের সময় আগে থেকে ভরা তথ্য (যেমন Issue থেকে) */
  prefill?: { membershipId?: string; amount?: number; date?: string };
  defaultDate: string;
  minDate: string;
  maxDate: string;
};

function Body({ onClose, mode, members, initial, prefill, defaultDate, minDate, maxDate }: Omit<Props, "open">) {
  const [membershipId, setMembershipId] = useState(
    initial?.membershipId ?? prefill?.membershipId ?? members[0]?.id ?? ""
  );
  const [date, setDate] = useState(initial?.date ?? prefill?.date ?? defaultDate);
  const [amount, setAmount] = useState(
    initial ? String(initial.amount) : prefill?.amount ? String(prefill.amount) : ""
  );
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
      const payload = { membershipId, date, amount: value, note: note.trim() || undefined };
      const res =
        mode === "add"
          ? await addDepositAction(payload)
          : await updateDepositAction(initial!.id, payload);
      if (res.error) setError(res.error);
      else onClose();
    });
  }

  return (
    <form onSubmit={submit} className="p-6">
      <h2 className="text-lg font-semibold">{mode === "add" ? "জমা যোগ করুন" : "জমা সম্পাদনা"}</h2>

      {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="mt-4 space-y-4">
        <div>
          <label htmlFor="dep-member" className={labelClass}>Member</label>
          <select
            id="dep-member"
            value={membershipId}
            onChange={(e) => setMembershipId(e.target.value)}
            disabled={mode === "edit" || pending}
            className={`${inputClass} disabled:bg-slate-100`}
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="dep-date" className={labelClass}>তারিখ</label>
            <input
              id="dep-date"
              type="date"
              value={date}
              min={minDate}
              max={maxDate}
              onChange={(e) => setDate(e.target.value)}
              required
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="dep-amount" className={labelClass}>পরিমাণ (৳)</label>
            <input
              id="dep-amount"
              type="number"
              inputMode="decimal"
              min="1"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              autoFocus
              placeholder="যেমন: 3000"
              className={inputClass}
            />
          </div>
        </div>
        <div>
          <label htmlFor="dep-note" className={labelClass}>নোট (ঐচ্ছিক)</label>
          <input
            id="dep-note"
            value={note}
            maxLength={200}
            onChange={(e) => setNote(e.target.value)}
            placeholder="যেমন: bKash / নগদ"
            className={inputClass}
          />
        </div>
      </div>

      <div className="mt-6 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          বাতিল
        </button>
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          {pending ? "অপেক্ষা করুন..." : "সংরক্ষণ"}
        </button>
      </div>
    </form>
  );
}

export default function DepositDialog({ open, ...rest }: Props) {
  return (
    <Modal open={open} onClose={rest.onClose}>
      <Body {...rest} />
    </Modal>
  );
}
