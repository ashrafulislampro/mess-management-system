"use client";

import { useState, useTransition } from "react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { deactivateSubscriptionAction, extendSubscriptionAction } from "@/actions/admin.actions";
import { actionErrorMessage } from "@/lib/client-error";

export default function SubscriptionControls({
  messId,
  messName,
  hasSub,
}: {
  messId: string;
  messName: string;
  hasSub: boolean;
}) {
  const [months, setMonths] = useState("1");
  const [plan, setPlan] = useState<"FREE" | "MONTHLY" | "YEARLY">("MONTHLY");
  const [error, setError] = useState("");
  const [confirmOff, setConfirmOff] = useState(false);
  const [pending, startTransition] = useTransition();

  function extend() {
    setError("");
    startTransition(async () => {
      try {
        const res = await extendSubscriptionAction(messId, Number(months), plan);
        if (res.error) setError(res.error);
      } catch (err) {
        setError(actionErrorMessage(err));
      }
    });
  }

  function deactivate() {
    setConfirmOff(false);
    setError("");
    startTransition(async () => {
      try {
        const res = await deactivateSubscriptionAction(messId);
        if (res.error) setError(res.error);
      } catch (err) {
        setError(actionErrorMessage(err));
      }
    });
  }

  const sel = "rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm";

  return (
    <div className="flex flex-col items-start gap-1 lg:items-end">
      <div className="flex flex-wrap items-center gap-2">
        <select value={plan} onChange={(e) => setPlan(e.target.value as typeof plan)} disabled={pending} className={sel}>
          <option value="MONTHLY">Monthly</option>
          <option value="YEARLY">Yearly</option>
          <option value="FREE">Free</option>
        </select>
        <select value={months} onChange={(e) => setMonths(e.target.value)} disabled={pending} className={sel}>
          {[1, 2, 3, 6, 12, 24].map((m) => (
            <option key={m} value={m}>{m} মাস</option>
          ))}
        </select>
        <button onClick={extend} disabled={pending} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
          {hasSub ? "বাড়ান" : "সক্রিয় করুন"}
        </button>
        {hasSub && (
          <button onClick={() => setConfirmOff(true)} disabled={pending} className="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-60">
            নিষ্ক্রিয়
          </button>
        )}
      </div>
      {error && <p className="max-w-xs text-xs text-red-600">{error}</p>}

      <ConfirmDialog
        open={confirmOff}
        danger
        title="Subscription নিষ্ক্রিয় করবেন?"
        message={`"${messName}" mess-এর subscription এখনই বন্ধ হবে। সদস্যরা সব তথ্য দেখতে পারবে, কিন্তু নতুন এন্ট্রি বা বদল করতে পারবে না।`}
        confirmLabel="নিষ্ক্রিয় করুন"
        cancelLabel="বাতিল"
        onConfirm={deactivate}
        onCancel={() => setConfirmOff(false)}
      />
    </div>
  );
}
