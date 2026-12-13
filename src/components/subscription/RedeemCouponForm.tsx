"use client";

import { useState, useTransition } from "react";
import { redeemCouponAction } from "@/actions/subscription.actions";
import { inputClass } from "@/components/forms/AuthShell";
import { actionErrorMessage } from "@/lib/client-error";

export default function RedeemCouponForm() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    startTransition(async () => {
      try {
        const res = await redeemCouponAction(code);
        if (res.error) setError(res.error);
        else {
          setMessage(res.message ?? "Coupon প্রয়োগ হয়েছে");
          setCode("");
        }
      } catch (err) {
        setError(actionErrorMessage(err));
      }
    });
  }

  return (
    <form onSubmit={submit}>
      <div className="flex flex-wrap gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Coupon code, যেমন WELCOME3"
          autoComplete="off"
          className={`${inputClass} mt-0 max-w-xs font-mono uppercase tracking-widest`}
        />
        <button
          type="submit"
          disabled={pending || !code.trim()}
          className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          {pending ? "অপেক্ষা করুন..." : "প্রয়োগ করুন"}
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {message && <p className="mt-2 text-sm text-emerald-700">{message}</p>}
    </form>
  );
}
