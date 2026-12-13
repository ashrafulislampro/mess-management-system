"use client";

import { useState, useTransition } from "react";
import { createCouponAction } from "@/actions/admin.actions";
import { inputClass, labelClass } from "@/components/forms/AuthShell";
import { actionErrorMessage } from "@/lib/client-error";
import { COUPON_DEFAULT_MONTHS } from "@/lib/plans";

export default function CouponForm() {
  const [code, setCode] = useState("");
  const [months, setMonths] = useState(String(COUPON_DEFAULT_MONTHS));
  const [maxUses, setMaxUses] = useState("");
  const [expiresOn, setExpiresOn] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    startTransition(async () => {
      try {
        const res = await createCouponAction({
          code: code || undefined,
          freeMonths: Number(months),
          maxUses: maxUses ? Number(maxUses) : undefined,
          expiresOn: expiresOn || undefined,
          note: note || undefined,
        });
        if (res.error) setError(res.error);
        else {
          setMessage(res.message ?? "Coupon তৈরি হয়েছে");
          setCode("");
          setMaxUses("");
          setExpiresOn("");
          setNote("");
        }
      } catch (err) {
        setError(actionErrorMessage(err));
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="cp-code" className={labelClass}>Code (ফাঁকা রাখলে নিজে তৈরি হবে)</label>
          <input id="cp-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="যেমন: WELCOME3" autoComplete="off" className={`${inputClass} font-mono uppercase`} />
        </div>
        <div>
          <label htmlFor="cp-months" className={labelClass}>ফ্রি মাস</label>
          <input id="cp-months" type="number" min="1" max="36" value={months} onChange={(e) => setMonths(e.target.value)} required className={inputClass} />
        </div>
        <div>
          <label htmlFor="cp-max" className={labelClass}>সর্বোচ্চ ব্যবহার (ঐচ্ছিক)</label>
          <input id="cp-max" type="number" min="1" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} placeholder="সীমাহীন" className={inputClass} />
        </div>
        <div>
          <label htmlFor="cp-exp" className={labelClass}>মেয়াদ (ঐচ্ছিক)</label>
          <input id="cp-exp" type="date" value={expiresOn} onChange={(e) => setExpiresOn(e.target.value)} className={inputClass} />
        </div>
      </div>
      <div>
        <label htmlFor="cp-note" className={labelClass}>নোট (ঐচ্ছিক, কাকে দেওয়া হলো)</label>
        <input id="cp-note" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} className={inputClass} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
          {pending ? "অপেক্ষা করুন..." : "Coupon তৈরি করুন"}
        </button>
        {error && <p className="text-sm text-red-600">{error}</p>}
        {message && <p className="text-sm font-medium text-emerald-700">{message}</p>}
      </div>
    </form>
  );
}
