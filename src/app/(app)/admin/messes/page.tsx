import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/super-admin";
import { evaluateSubscription } from "@/lib/subscription";
import SubscriptionControls from "@/components/admin/SubscriptionControls";

export const metadata = { title: "Messes (Super Admin)" };

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });

const STATE_UI = {
  ACTIVE: { text: "সচল", cls: "bg-emerald-100 text-emerald-800" },
  EXPIRED: { text: "মেয়াদ শেষ", cls: "bg-red-100 text-red-700" },
  INACTIVE: { text: "নিষ্ক্রিয়", cls: "bg-red-100 text-red-700" },
  NONE: { text: "subscription নেই", cls: "bg-slate-200 text-slate-700" },
} as const;

export default async function AdminMessesPage() {
  await requireSuperAdmin();

  const [messes, memberCounts] = await Promise.all([
    prisma.mess.findMany({ include: { subscription: true }, orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.membership.groupBy({ by: ["messId"], where: { status: "ACTIVE" }, _count: { _all: true } }),
  ]);
  const countOf = new Map(memberCounts.map((c) => [c.messId, c._count._all]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Messes</h1>
        <p className="mt-1 text-slate-600">সব mess-এর subscription দেখা এবং হাতে সক্রিয় বা বাড়ানো (যেমন অফলাইনে টাকা পাওয়ার পর)।</p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white">
        {messes.length === 0 ? (
          <p className="p-6 text-sm text-slate-600">এখনও কোনো mess নেই।</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {messes.map((m) => {
              const s = evaluateSubscription(m.subscription);
              const ui = STATE_UI[s.state];
              return (
                <li key={m.id} className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <p className="font-semibold">{m.name}</p>
                    <p className="text-xs text-slate-500">
                      সক্রিয় সদস্য {countOf.get(m.id) ?? 0} জন · তৈরি {dateFmt.format(m.createdAt)}
                    </p>
                    <p className="mt-1 text-sm">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ui.cls}`}>{ui.text}</span>
                      {s.plan && <span className="ml-2 text-slate-600">{s.plan}</span>}
                      {s.state === "ACTIVE" && (
                        <span className="ml-2 text-slate-600">
                          {s.endsAt ? `${dateFmt.format(s.endsAt)} পর্যন্ত (${s.daysLeft} দিন)` : "সীমাহীন"}
                        </span>
                      )}
                    </p>
                    {m.subscription?.note && <p className="mt-0.5 text-xs text-slate-500">{m.subscription.note}</p>}
                  </div>
                  <SubscriptionControls messId={m.id} messName={m.name} hasSub={!!m.subscription} />
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
