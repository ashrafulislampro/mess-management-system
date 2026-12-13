import { PAYMENT_METHODS } from "@/lib/plans";

// ডেমো: এই মাধ্যমগুলো SSLCommerz integrate হলে চালু হবে
export default function PaymentMethods({ title = "পেমেন্টের মাধ্যম" }: { title?: string }) {
  return (
    <div>
      {title && <p className="text-xs font-medium text-slate-500">{title}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        {PAYMENT_METHODS.map((m) => (
          <span key={m.name} className={`rounded-full px-3 py-1 text-xs font-semibold ${m.cls}`}>
            {m.name}
          </span>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-slate-400">SSLCommerz-এর মাধ্যমে নিরাপদ পেমেন্ট (শীঘ্রই চালু হবে)</p>
    </div>
  );
}
