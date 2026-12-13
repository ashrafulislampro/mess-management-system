import Link from "next/link";
import { COUPON_DEFAULT_MONTHS, PLANS, PLAN_FEATURES, YEARLY_SAVING } from "@/lib/plans";
import PaymentMethods from "@/components/subscription/PaymentMethods";

export default function Pricing() {
  const list = [PLANS.MONTHLY, PLANS.YEARLY];
  return (
    <section id="pricing" className="mx-auto max-w-6xl px-4 py-16">
      <div className="text-center">
        <h2 className="text-3xl font-bold">Pricing</h2>
        <p className="mt-2 text-slate-600">সহজ ও স্বল্প খরচ। Coupon code থাকলে প্রথম {COUPON_DEFAULT_MONTHS} মাস ফ্রি।</p>
      </div>

      <div className="mx-auto mt-10 grid max-w-3xl gap-5 sm:grid-cols-2">
        {list.map((p) => {
          const yearly = p.key === "YEARLY";
          return (
            <div key={p.key} className={`relative rounded-2xl border p-6 ${yearly ? "border-emerald-500 shadow-lg" : "border-slate-200"}`}>
              {yearly && (
                <span className="absolute -top-3 right-5 rounded-full bg-emerald-600 px-3 py-0.5 text-xs font-semibold text-white">
                  ৳{YEARLY_SAVING} সাশ্রয়
                </span>
              )}
              <h3 className="text-xl font-semibold">{p.label}</h3>
              <p className="text-sm text-slate-500">{p.note}</p>
              <p className="mt-4 text-4xl font-bold text-slate-900">
                ৳{p.price}
                <span className="text-base font-medium text-slate-500"> / {p.per}</span>
              </p>
              <ul className="mt-4 space-y-2 text-sm text-slate-700">
                {PLAN_FEATURES.map((i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-emerald-600">✓</span>
                    {i}
                  </li>
                ))}
              </ul>
              <Link
                href="/register"
                className={`mt-6 block rounded-lg px-4 py-2.5 text-center font-semibold ${
                  yearly ? "bg-emerald-600 text-white hover:bg-emerald-700" : "border border-slate-300 text-slate-700 hover:bg-slate-50"
                }`}
              >
                Get Started
              </Link>
            </div>
          );
        })}
      </div>

      <div className="mx-auto mt-6 max-w-3xl rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5">
        <PaymentMethods title="যেসব মাধ্যমে পেমেন্ট করা যাবে" />
      </div>
    </section>
  );
}
