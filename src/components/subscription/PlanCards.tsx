import { PLANS, PLAN_FEATURES, YEARLY_SAVING } from "@/lib/plans";
import PaymentMethods from "./PaymentMethods";

// ডেমো ডিজাইন: দেখা যায়, কিন্তু "Pay" বাটন এখনও নিষ্ক্রিয়
export default function PlanCards() {
  const list = [PLANS.MONTHLY, PLANS.YEARLY];
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {list.map((p) => {
        const yearly = p.key === "YEARLY";
        return (
          <div key={p.key} className={`relative rounded-2xl border bg-white p-5 ${yearly ? "border-emerald-500 shadow-md" : "border-slate-200"}`}>
            {yearly && (
              <span className="absolute -top-3 right-4 rounded-full bg-emerald-600 px-3 py-0.5 text-xs font-semibold text-white">
                ৳{YEARLY_SAVING} সাশ্রয়
              </span>
            )}
            <h3 className="text-lg font-semibold">{p.label}</h3>
            <p className="text-sm text-slate-500">{p.note}</p>
            <p className="mt-3 text-3xl font-bold">
              ৳{p.price}
              <span className="text-base font-medium text-slate-500"> / {p.per}</span>
            </p>
            <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
              {PLAN_FEATURES.map((f) => (
                <li key={f} className="flex gap-2">
                  <span className="text-emerald-600">✓</span>
                  {f}
                </li>
              ))}
            </ul>
            <button
              type="button"
              disabled
              title="SSLCommerz integrate হলে চালু হবে"
              className="mt-5 w-full rounded-lg bg-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-500 disabled:cursor-not-allowed"
            >
              ৳{p.price} পেমেন্ট করুন (শীঘ্রই)
            </button>
          </div>
        );
      })}
      <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 sm:col-span-2">
        <PaymentMethods />
      </div>
    </div>
  );
}
