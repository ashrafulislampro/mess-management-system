"use client";

import { useActionState, useState } from "react";
import { createMessAction, type MessFormState } from "@/actions/mess.actions";
import { buttonClass, inputClass, labelClass } from "./AuthShell";
import PaymentMethods from "@/components/subscription/PaymentMethods";
import { COUPON_DEFAULT_MONTHS, PLANS } from "@/lib/plans";

const initial: MessFormState = {};

type PlanKey = "COUPON" | "MONTHLY" | "YEARLY";

export default function CreateMessForm({ isSuper = false }: { isSuper?: boolean }) {
  const [state, formAction, isPending] = useActionState(createMessAction, initial);
  const [plan, setPlan] = useState<PlanKey>("COUPON");
  const fe = state.fieldErrors;
  const payPlan = plan === "MONTHLY" || plan === "YEARLY";

  const optionCls = (active: boolean) =>
    `flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${active ? "border-emerald-500 bg-emerald-50" : "border-slate-200 hover:bg-slate-50"}`;

  return (
    <form action={formAction} className="space-y-4">
      {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}

      <div>
        <label htmlFor="name" className={labelClass}>Mess name</label>
        <input id="name" name="name" required defaultValue={state.values?.name} placeholder="যেমন: Sunrise Mess" className={inputClass} />
        {fe?.name && <p className="mt-1 text-xs text-red-600">{fe.name[0]}</p>}
      </div>
      <div>
        <label htmlFor="address" className={labelClass}>Address (ঐচ্ছিক)</label>
        <input id="address" name="address" defaultValue={state.values?.address} placeholder="এলাকা বা এলাকার নাম" className={inputClass} />
        {fe?.address && <p className="mt-1 text-xs text-red-600">{fe.address[0]}</p>}
      </div>

      <fieldset>
        <legend className={labelClass}>Subscription</legend>
        <input type="hidden" name="plan" value={plan} />
        <div className="mt-2 space-y-2">
          <label className={optionCls(plan === "COUPON")}>
            <input type="radio" checked={plan === "COUPON"} onChange={() => setPlan("COUPON")} className="mt-1" />
            <span>
              <span className="block text-sm font-semibold">Coupon code ({COUPON_DEFAULT_MONTHS} মাস ফ্রি)</span>
              <span className="block text-xs text-slate-500">Super Admin-এর দেওয়া code থাকলে সঙ্গে সঙ্গে mess তৈরি হবে</span>
            </span>
          </label>
          {([PLANS.MONTHLY, PLANS.YEARLY] as const).map((p) => (
            <label key={p.key} className={optionCls(plan === p.key)}>
              <input type="radio" checked={plan === p.key} onChange={() => setPlan(p.key)} className="mt-1" />
              <span>
                <span className="block text-sm font-semibold">
                  {p.label} — ৳{p.price}/{p.per} <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">শীঘ্রই</span>
                </span>
                <span className="block text-xs text-slate-500">{p.note}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {plan === "COUPON" && (
        <div>
          <label htmlFor="couponCode" className={labelClass}>
            Coupon code{isSuper ? " (ঐচ্ছিক, আপনি Super Admin)" : ""}
          </label>
          <input
            id="couponCode"
            name="couponCode"
            defaultValue={state.values?.couponCode}
            autoComplete="off"
            required={!isSuper}
            placeholder="যেমন: WELCOME3"
            className={`${inputClass} font-mono uppercase tracking-widest`}
          />
          {fe?.couponCode && <p className="mt-1 text-xs text-red-600">{fe.couponCode[0]}</p>}
        </div>
      )}

      {payPlan && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3">
          <PaymentMethods />
          <p className="mt-2 text-xs text-slate-600">
            অনলাইন পেমেন্ট এখনও চালু হয়নি। এখন coupon code দিয়ে {COUPON_DEFAULT_MONTHS} মাস ফ্রি subscription নিয়ে mess তৈরি করুন।
          </p>
        </div>
      )}

      {payPlan ? (
        <button type="button" disabled className="w-full cursor-not-allowed rounded-lg bg-slate-200 px-4 py-2.5 font-semibold text-slate-500">
          ৳{PLANS[plan as "MONTHLY" | "YEARLY"].price} পেমেন্ট করে mess তৈরি (শীঘ্রই)
        </button>
      ) : (
        <button type="submit" disabled={isPending} className={buttonClass}>
          {isPending ? "তৈরি হচ্ছে..." : "Create mess"}
        </button>
      )}
      <p className="text-xs text-slate-500">আপনি এই mess-এর Admin হবেন। তৈরির পর invite code পাবেন।</p>
    </form>
  );
}
