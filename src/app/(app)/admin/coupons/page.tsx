import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/super-admin";
import CouponForm from "@/components/admin/CouponForm";
import CouponToggle from "@/components/admin/CouponToggle";

export const metadata = { title: "Coupons (Super Admin)" };

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });

export default async function CouponsPage() {
  await requireSuperAdmin();
  const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  const now = Date.now();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Coupons</h1>
        <p className="mt-1 text-slate-600">ফ্রি subscription-এর code তৈরি ও পরিচালনা (শুধু Super Admin)।</p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="mb-3 font-semibold">নতুন coupon</h2>
        <CouponForm />
      </section>

      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="bg-slate-50 text-xs text-slate-500">
              <th className="px-4 py-2 text-left font-medium">Code</th>
              <th className="px-3 py-2 text-right font-medium">ফ্রি মাস</th>
              <th className="px-3 py-2 text-right font-medium">ব্যবহার</th>
              <th className="px-3 py-2 text-left font-medium">মেয়াদ</th>
              <th className="px-3 py-2 text-left font-medium">অবস্থা</th>
              <th className="px-3 py-2 text-left font-medium">নোট</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody>
            {coupons.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-6 text-center text-slate-500">এখনও কোনো coupon নেই।</td></tr>
            )}
            {coupons.map((c) => {
              const expired = c.expiresAt && c.expiresAt.getTime() <= now;
              const full = c.maxUses !== null && c.usedCount >= c.maxUses;
              const state = !c.isActive
                ? { t: "নিষ্ক্রিয়", cls: "bg-slate-200 text-slate-700" }
                : expired
                ? { t: "মেয়াদ শেষ", cls: "bg-red-100 text-red-700" }
                : full
                ? { t: "সীমা শেষ", cls: "bg-amber-100 text-amber-800" }
                : { t: "সচল", cls: "bg-emerald-100 text-emerald-800" };
              return (
                <tr key={c.id} className="border-t border-slate-100">
                  <td className="px-4 py-2 font-mono font-semibold tracking-wider">{c.code}</td>
                  <td className="px-3 py-2 text-right">{c.freeMonths}</td>
                  <td className="px-3 py-2 text-right">{c.usedCount}{c.maxUses !== null ? ` / ${c.maxUses}` : " / ∞"}</td>
                  <td className="px-3 py-2">{c.expiresAt ? dateFmt.format(c.expiresAt) : "—"}</td>
                  <td className="px-3 py-2"><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${state.cls}`}>{state.t}</span></td>
                  <td className="px-3 py-2 text-slate-600">{c.note ?? ""}</td>
                  <td className="px-4 py-2 text-right"><CouponToggle couponId={c.id} isActive={c.isActive} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
