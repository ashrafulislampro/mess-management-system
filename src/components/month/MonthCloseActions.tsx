"use client";

import { useState, useTransition } from "react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { closeMonthAction, reopenMonthAction } from "@/actions/month.actions";
import { actionErrorMessage } from "@/lib/client-error";

export default function MonthCloseActions({
  mode,
  year,
  month,
  label,
  rateText,
  blocked,
  warning,
}: {
  mode: "close" | "reopen";
  year: number;
  month: number;
  /** যেমন "December 2026" */
  label: string;
  rateText?: string;
  /** দিলে বাটন নিষ্ক্রিয় থাকে */
  blocked?: string;
  warning?: string;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function run() {
    setOpen(false);
    setError("");
    startTransition(async () => {
      try {
        const res = mode === "close" ? await closeMonthAction(year, month) : await reopenMonthAction(year, month);
        if (res.error) setError(res.error);
      } catch (err) {
        setError(actionErrorMessage(err));
      }
    });
  }

  return (
    <div>
      {mode === "close" ? (
        <button
          onClick={() => setOpen(true)}
          disabled={pending || !!blocked}
          title={blocked}
          className="rounded-lg bg-emerald-600 px-5 py-2.5 font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "অপেক্ষা করুন..." : `${label} মাস বন্ধ করুন`}
        </button>
      ) : (
        <button
          onClick={() => setOpen(true)}
          disabled={pending}
          className="rounded-lg border border-red-300 px-5 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
        >
          {pending ? "অপেক্ষা করুন..." : "মাস আবার খুলুন"}
        </button>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

      <ConfirmDialog
        open={open}
        danger={mode === "reopen"}
        title={mode === "close" ? `${label} মাস বন্ধ করবেন?` : `${label} মাস আবার খুলবেন?`}
        message={
          mode === "close" ? (
            <div className="space-y-2">
              <p>
                Meal rate {rateText ? <b>{rateText}</b> : ""} নির্ধারিত হবে এবং প্রত্যেকের চূড়ান্ত ব্যালেন্স সংরক্ষিত হয়ে পরের মাসে carry forward হবে।
                এরপর এই মাসের কোনো মিল, জমা, বাজার বা বিল বদলানো যাবে না।
              </p>
              {warning && <p className="rounded-lg bg-amber-50 p-2 text-amber-800">{warning}</p>}
            </div>
          ) : (
            "মাসের সংরক্ষিত চূড়ান্ত হিসাব (Meal rate ও সবার ব্যালেন্স) মুছে যাবে এবং মাসটি সম্পাদনাযোগ্য হবে। সংশোধনের পর আবার বন্ধ করতে হবে।"
          )
        }
        confirmLabel={mode === "close" ? "মাস বন্ধ করুন" : "আবার খুলুন"}
        cancelLabel="বাতিল"
        onConfirm={run}
        onCancel={() => setOpen(false)}
      />
    </div>
  );
}
