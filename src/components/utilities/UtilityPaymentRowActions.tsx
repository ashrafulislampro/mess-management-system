"use client";

import { useState, useTransition } from "react";
import Modal from "@/components/ui/Modal";
import { addUtilityPaymentAction, deleteUtilityPaymentAction } from "@/actions/utility.actions";
import { inputClass, labelClass } from "@/components/forms/AuthShell";
import { actionErrorMessage } from "@/lib/client-error";
import { money } from "@/lib/money";

interface Props {
  year: number;
  month: number;
  member: { id: string; name: string };
  totalShare: number;
  payments: Array<{ id: string; amount: number; paidAt: Date }>;
  editable: boolean;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function PaymentBody({ onClose, year, month, member, totalShare, payments, editable }: Omit<Props, "open"> & { onClose: () => void }) {
  const paidSoFar = round2(payments.reduce((s, p) => s + p.amount, 0));
  const remaining = Math.max(0, round2(totalShare - paidSoFar));

  const [amount, setAmount] = useState(remaining > 0 ? String(remaining) : "");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const value = Number(amount);
    if (!amount.trim() || !Number.isFinite(value) || value <= 0) {
      setError("সঠিক পরিমাণ লিখুন");
      return;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(amount.trim())) {
      setError("দশমিকের পর সর্বোচ্চ ২ ঘর দেওয়া যাবে");
      return;
    }

    startTransition(async () => {
      try {
        const res = await addUtilityPaymentAction({ year, month, membershipId: member.id, amount: value });
        if (res.error) setError(res.error);
        else {
          setAmount("");
          // পপআপ খোলা রাখা হচ্ছে যাতে একাধিক পেমেন্ট দেখা যায় বা এডমিন চাইলে বন্ধ করতে পারে
        }
      } catch (err) {
        setError(actionErrorMessage(err));
      }
    });
  }

  function handleDelete(id: string) {
    setError("");
    startTransition(async () => {
      try {
        const res = await deleteUtilityPaymentAction(id);
        if (res.error) setError(res.error);
      } catch (err) {
        setError(actionErrorMessage(err));
      }
    });
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{member.name}-এর বিল জমা</h2>
        <button onClick={onClose} className="text-slate-400 hover:text-slate-600">✕</button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
          <p className="text-xs text-slate-500">মোট ইউটিলিটি ভাগ</p>
          <p className="text-lg font-bold">{money(totalShare)}</p>
        </div>
        <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3">
          <p className="text-xs text-emerald-700">পরিশোধিত</p>
          <p className="text-lg font-bold text-emerald-800">{money(paidSoFar)}</p>
        </div>
      </div>

      {remaining > 0 && editable && (
        <form onSubmit={handleAdd} className="mt-6 border-t border-slate-100 pt-5">
          <p className="mb-2 text-sm font-medium text-slate-700">নতুন পেমেন্ট যোগ করুন (বাকি: {money(remaining)})</p>
          {error && <p className="mb-3 text-xs text-red-600">{error}</p>}
          <div className="flex gap-2">
            <input
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => {
                const v = e.target.value;
                if (v === "" || /^\d*\.?\d{0,2}$/.test(v)) setAmount(v);
              }}
              placeholder="পরিমাণ"
              className={inputClass}
              required
            />
            <button
              type="submit"
              disabled={pending}
              className="whitespace-nowrap rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              জমা দিন
            </button>
          </div>
        </form>
      )}

      {payments.length > 0 && (
        <div className="mt-6">
          <p className="mb-2 text-sm font-medium text-slate-700">পেমেন্ট হিস্ট্রি</p>
          <ul className="divide-y divide-slate-50 rounded-xl border border-slate-100">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between p-3 text-sm">
                <div>
                  <p className="font-medium">{money(p.amount)}</p>
                  <p className="text-xs text-slate-400">{new Date(p.paidAt).toLocaleDateString("bn-BD")}</p>
                </div>
                {editable && (
                  <button
                    onClick={() => handleDelete(p.id)}
                    disabled={pending}
                    className="text-xs font-medium text-red-600 hover:underline disabled:opacity-60"
                  >
                    মুছে ফেলুন
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-6">
        <button
          onClick={onClose}
          className="w-full rounded-lg border border-slate-300 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          বন্ধ করুন
        </button>
      </div>
    </div>
  );
}

export default function UtilityPaymentRowActions({
  year, month, member, totalShare, payments, editable,
}: Props) {
  const [open, setOpen] = useState(false);
  const paidSoFar = round2(payments.reduce((s, p) => s + p.amount, 0));
  const fullyPaid = paidSoFar >= totalShare - 0.01;

  return (
    <>
      <div className="flex items-center justify-end gap-2 whitespace-nowrap">
        {paidSoFar > 0 && (
          <span className={`text-xs font-medium ${fullyPaid ? "rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-800" : "text-emerald-700"}`}>
            {fullyPaid ? "✓ পরিশোধিত" : `✓ ${money(paidSoFar)} জমা`}
          </span>
        )}
        {editable && (
          <button
            onClick={() => setOpen(true)}
            className="rounded-lg border border-emerald-600 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
          >
            {paidSoFar > 0 ? "আরও জমা/হিস্ট্রি" : "জমা দিন"}
          </button>
        )}
      </div>

      <Modal open={open} onClose={() => setOpen(false)}>
        <PaymentBody
          year={year}
          month={month}
          member={member}
          totalShare={totalShare}
          payments={payments}
          editable={editable}
          onClose={() => setOpen(false)}
        />
      </Modal>
    </>
  );
}
