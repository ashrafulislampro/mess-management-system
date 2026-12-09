import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getActiveMembership, getMyMemberships, requireSession } from "@/lib/tenant";
import { setActiveMessAction } from "@/actions/mess.actions";

export const metadata = { title: "Dashboard" };

const statusLabel: Record<string, { text: string; cls: string }> = {
  ACTIVE: { text: "সক্রিয়", cls: "bg-emerald-100 text-emerald-800" },
  PENDING: { text: "অনুমোদনের অপেক্ষায়", cls: "bg-amber-100 text-amber-800" },
  REJECTED: { text: "অনুরোধ বাতিল", cls: "bg-red-100 text-red-700" },
  REMOVED: { text: "সরানো হয়েছে", cls: "bg-slate-200 text-slate-700" },
};

export default async function DashboardPage() {
  const session = await requireSession();
  const memberships = await getMyMemberships(session.user.id);
  const active = await getActiveMembership(session.user.id);

  let memberCount = 0;
  let pendingCount = 0;
  if (active) {
    [memberCount, pendingCount] = await Promise.all([
      prisma.membership.count({ where: { messId: active.messId, status: "ACTIVE" } }),
      active.role === "ADMIN"
        ? prisma.membership.count({ where: { messId: active.messId, status: "PENDING" } })
        : Promise.resolve(0),
    ]);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">স্বাগতম, {session.user.name}</h1>
        <p className="mt-1 text-slate-600">আপনার mess ও সদস্যপদের অবস্থা এখানে দেখুন।</p>
      </div>

      {active && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">বর্তমান mess</p>
          <h2 className="text-xl font-bold">{active.mess.name}</h2>
          <p className="text-sm text-slate-600">
            আপনার role: <span className="font-medium">{active.role}</span> · সদস্য {memberCount} জন
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/members" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
              Members{pendingCount > 0 ? ` (${pendingCount} অনুরোধ)` : ""}
            </Link>
          </div>
          <p className="mt-4 text-sm text-slate-500">Meal, Balance, Market ও Utility sheet পরের ধাপে যুক্ত হবে।</p>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">আপনার Mess তালিকা</h2>
          <Link href="/join-mess" className="text-sm font-medium text-emerald-700 hover:underline">
            + Join / Create
          </Link>
        </div>

        {memberships.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">
            আপনি এখনও কোনো mess-এ যুক্ত নন।{" "}
            <Link href="/join-mess" className="font-medium text-emerald-700 hover:underline">
              নতুন mess তৈরি করুন বা invite code দিয়ে যোগ দিন
            </Link>
            ।
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {memberships.map((m) => {
              const s = statusLabel[m.status];
              const isCurrent = active?.messId === m.messId;
              return (
                <li key={m.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium">
                      {m.mess.name}
                      {isCurrent && <span className="ml-2 text-xs text-emerald-700">● চালু</span>}
                    </p>
                    <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${s.cls}`}>
                      {s.text}
                    </span>
                  </div>
                  {m.status === "ACTIVE" && !isCurrent && (
                    <form action={setActiveMessAction}>
                      <input type="hidden" name="messId" value={m.messId} />
                      <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50">
                        Open
                      </button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
