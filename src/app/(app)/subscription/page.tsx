import { requireActiveMembership } from "@/lib/tenant";
import { isAdmin } from "@/lib/permissions";
import { getSubscriptionState } from "@/lib/subscription";
import { PLANS } from "@/lib/plans";
import PlanCards from "@/components/subscription/PlanCards";
import RedeemCouponForm from "@/components/subscription/RedeemCouponForm";

export const metadata = { title: "Subscription" };

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" });

const STATE_UI = {
  ACTIVE: { text: "সচল", cls: "bg-emerald-100 text-emerald-800" },
  EXPIRED: { text: "মেয়াদ শেষ", cls: "bg-red-100 text-red-700" },
  INACTIVE: { text: "নিষ্ক্রিয়", cls: "bg-red-100 text-red-700" },
  NONE: { text: "নেই", cls: "bg-slate-200 text-slate-700" },
} as const;

export default async function SubscriptionPage() {
  const { membership } = await requireActiveMembership();
  const admin = isAdmin(membership.role);
  const s = await getSubscriptionState(membership.messId);
  const ui = STATE_UI[s.state];

  const planLabel =
    s.plan === "MONTHLY" ? `${PLANS.MONTHLY.label} (৳${PLANS.MONTHLY.price}/মাস)`
    : s.plan === "YEARLY" ? `${PLANS.YEARLY.label} (৳${PLANS.YEARLY.price}/বছর)`
    : s.plan === "FREE" ? "Free (coupon বা Super Admin)"
    : "—";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Subscription</h1>
        <p className="mt-1 text-slate-600">{membership.mess.name}</p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">বর্তমান অবস্থা</h2>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${ui.cls}`}>{ui.text}</span>
        </div>

        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-slate-500">প্ল্যান</dt>
            <dd className="font-medium">{planLabel}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">মেয়াদ শেষ</dt>
            <dd className="font-medium">{s.endsAt ? dateFmt.format(s.endsAt) : s.state === "ACTIVE" ? "সীমাহীন" : "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">বাকি দিন</dt>
            <dd className="font-medium">{s.state === "ACTIVE" ? (s.daysLeft === null ? "সীমাহীন" : `${s.daysLeft} দিন`) : "০"}</dd>
          </div>
        </dl>
        {s.sub?.note && <p className="mt-3 text-xs text-slate-500">{s.sub.note}</p>}

        {s.state !== "ACTIVE" && (
          <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
            Subscription সচল নেই, তাই এখন শুধু সব তথ্য দেখা যাবে। মিল, জমা, বাজার বা বিলের নতুন এন্ট্রি বা বদল করা যাবে না।
            {admin ? " নিচে coupon প্রয়োগ করে বা পেমেন্ট করে নবায়ন করুন।" : " Admin-কে নবায়ন করতে বলুন।"}
          </p>
        )}
        {s.state === "ACTIVE" && s.daysLeft !== null && s.daysLeft <= 7 && (
          <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">মেয়াদ আর {s.daysLeft} দিন বাকি। সময়মতো নবায়ন করুন।</p>
        )}
      </section>

      {admin && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold">Coupon code</h2>
          <p className="mb-3 mt-1 text-sm text-slate-600">
            Super Admin-এর দেওয়া code প্রয়োগ করলে ফ্রি মেয়াদ যোগ হবে। সচল থাকলে বর্তমান মেয়াদের শেষ থেকে বাড়বে।
          </p>
          <RedeemCouponForm />
        </section>
      )}

      <section>
        <h2 className="font-semibold">প্ল্যান ও পেমেন্ট</h2>
        <p className="mb-3 mt-1 text-sm text-slate-600">
          অনলাইন পেমেন্ট (bKash, Nagad, Rocket ও ব্যাংক) SSLCommerz-এর মাধ্যমে শীঘ্রই চালু হবে। এখন নিচের ডিজাইন শুধু দেখার জন্য।
        </p>
        <PlanCards />
      </section>
    </div>
  );
}
