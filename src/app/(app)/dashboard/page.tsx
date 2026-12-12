import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getActiveMembership, getMyMemberships, requireSession } from "@/lib/tenant";
import { setActiveMessAction } from "@/actions/mess.actions";
import { dhakaToday, monthLabel, shiftMonth } from "@/lib/dates";
import { COUNTED_STATUSES, fmt } from "@/lib/meals";
import { money, signedMoney } from "@/lib/money";

export const metadata = { title: "Dashboard" };

const statusLabel: Record<string, { text: string; cls: string }> = {
  ACTIVE: { text: "সক্রিয়", cls: "bg-emerald-100 text-emerald-800" },
  PENDING: { text: "অনুমোদনের অপেক্ষায়", cls: "bg-amber-100 text-amber-800" },
  REJECTED: { text: "অনুরোধ বাতিল", cls: "bg-red-100 text-red-700" },
  REMOVED: { text: "সরানো হয়েছে", cls: "bg-slate-200 text-slate-700" },
};

const monthShort = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });
const num = (v: unknown) => Number(v ?? 0);
// শর্ত না মিললে ফাঁকা তালিকা (ধরন ঠিক রাখতে এই helper)
const maybe = async <T,>(cond: unknown, fn: () => Promise<T[]>): Promise<T[]> => (cond ? fn() : []);
const colorOf = (n: number) => (n < 0 ? "text-red-600" : n > 0 ? "text-emerald-700" : "text-slate-500");

export default async function DashboardPage() {
  const session = await requireSession();
  const memberships = await getMyMemberships(session.user.id);
  const active = await getActiveMembership(session.user.id);

  // ---------- চলতি মাসের হিসাব ----------
  let report: Awaited<ReturnType<typeof loadReport>> | null = null;
  let pendingJoin = 0;
  if (active) {
    report = await loadReport(active.messId, active.id);
    if (active.role === "ADMIN") {
      pendingJoin = await prisma.membership.count({ where: { messId: active.messId, status: "PENDING" } });
    }
  }

  const me = report?.rows.find((r) => r.isMe) ?? null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">স্বাগতম, {session.user.name}</h1>
        <p className="mt-1 text-slate-600">আপনার mess-এর চলতি মাসের হিসাব এক নজরে।</p>
      </div>

      {active && report && (
        <>
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm text-slate-500">বর্তমান mess</p>
                <h2 className="text-xl font-bold">{active.mess.name}</h2>
                <p className="text-sm text-slate-600">
                  আপনার role: <span className="font-medium">{active.role}</span> · সক্রিয় সদস্য {report.activeCount} জন
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href="/members" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50">
                  Members{pendingJoin > 0 ? ` (${pendingJoin} অনুরোধ)` : ""}
                </Link>
              </div>
            </div>
          </section>

          {/* আপনার হিসাব */}
          {me && (
            <section className={`rounded-2xl border p-5 ${me.balance < 0 ? "border-red-200 bg-red-50" : "border-emerald-200 bg-emerald-50"}`}>
              <p className="text-sm text-slate-600">আপনার হিসাব · {monthLabel(report.year, report.month)} (এখন পর্যন্ত)</p>
              <p className={`mt-1 text-3xl font-bold ${me.balance < 0 ? "text-red-700" : "text-emerald-800"}`}>
                {me.balance < 0 ? `পরিশোধ করতে হবে ${money(-me.balance)}` : me.balance > 0 ? `আপনার অগ্রিম/পাওনা ${money(me.balance)}` : "কোনো বাকি নেই"}
              </p>

              <dl className="mt-4 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
                <div className="flex justify-between border-b border-black/5 pb-1">
                  <dt className="text-slate-600">
                    {me.carry < 0 ? "গত মাসের বাকি (due)" : me.carry > 0 ? "গত মাসের অগ্রিম" : "গত মাসের ব্যালেন্স"}
                  </dt>
                  <dd className={`font-semibold ${colorOf(me.carry)}`}>
                    {me.carry < 0 ? money(-me.carry) : money(me.carry)}
                  </dd>
                </div>
                <div className="flex justify-between border-b border-black/5 pb-1">
                  <dt className="text-slate-600">এই মাসের মিল ({fmt(me.meals)}টি × {money(Math.round(report.rate * 100) / 100)})</dt>
                  <dd className="font-semibold">{money(me.mealCost)}</dd>
                </div>
                <div className="flex justify-between border-b border-black/5 pb-1">
                  <dt className="text-slate-600">এই মাসের utility ভাগ</dt>
                  <dd className="font-semibold">{money(me.utility)}</dd>
                </div>
                <div className="flex justify-between border-b border-black/5 pb-1">
                  <dt className="text-slate-600">এই মাসে আপনার জমা</dt>
                  <dd className="font-semibold text-emerald-700">{money(me.deposit)}</dd>
                </div>
              </dl>

              {report.prevNote && <p className="mt-3 text-xs text-slate-600">{report.prevNote}</p>}
              <p className="mt-1 text-xs text-slate-500">
                মিলের খরচ বর্তমান আনুমানিক Meal rate অনুযায়ী। বাজার ও মিল যোগ হলে এটি বদলাবে, মাস বন্ধ হলে চূড়ান্ত হবে।
              </p>
            </section>
          )}

          {/* mess-এর সারাংশ */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">এই মাসের মোট বাজার খরচ</p>
              <p className="mt-1 text-2xl font-bold">{money(report.market)}</p>
              <Link href="/market" className="mt-1 inline-block text-xs text-emerald-700 hover:underline">Market Sheet →</Link>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="text-xs text-emerald-900/70">Meal rate (আনুমানিক)</p>
              <p className="mt-1 text-2xl font-bold text-emerald-800">{money(Math.round(report.rate * 100) / 100)}</p>
              <p className="mt-0.5 text-[11px] text-emerald-900/70">মোট মিল {fmt(report.totalMeals)}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Miss balance</p>
              <p className={`mt-1 text-2xl font-bold ${colorOf(report.missBalance)}`}>{signedMoney(report.missBalance)}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">জমা {money(report.totalDeposit)} + আগের ব্যালেন্স {signedMoney(report.totalCarry)}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">মোট utility bill</p>
              <p className="mt-1 text-2xl font-bold">{money(report.utility)}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">প্রত্যেকের ভাগ {money(report.utilityShare)}</p>
            </div>
          </div>
          <p className="text-xs text-slate-500">
            Miss balance = মোট জমা + আগের মাসের ব্যালেন্স − বাজার খরচ − utility bill, অর্থাৎ mess-এর হাতে আনুমানিক কত টাকা আছে (− হলে ঘাটতি)।
          </p>

          {/* সদস্যদের হিসাব */}
          <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <div className="px-4 pt-4">
              <h2 className="font-semibold">সদস্যদের হিসাব · {monthLabel(report.year, report.month)}</h2>
            </div>
            <table className="mt-3 min-w-full text-sm">
              <thead>
                <tr className="bg-slate-50 text-xs text-slate-500">
                  <th className="px-4 py-2 text-left font-medium">Member</th>
                  <th className="px-3 py-2 text-right font-medium">মিল</th>
                  <th className="px-3 py-2 text-right font-medium">মিলের খরচ</th>
                  <th className="px-3 py-2 text-right font-medium">Utility বিল</th>
                  <th className="px-3 py-2 text-right font-medium">মোট খরচ</th>
                  <th className="px-3 py-2 text-right font-medium">আগের ব্যালেন্স</th>
                  <th className="px-3 py-2 text-right font-medium">এই মাসের জমা</th>
                  <th className="px-4 py-2 text-right font-medium">ব্যালেন্স</th>
                </tr>
              </thead>
              <tbody>
                {report.rows.map((r) => (
                  <tr key={r.id} className={`border-t border-slate-100 ${r.isMe ? "bg-emerald-50/60" : ""}`}>
                    <td className="px-4 py-2 font-medium">
                      {r.name}
                      {r.isMe && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-normal text-slate-500">আপনি</span>}
                      {!r.isActive && <span className="ml-1 text-xs font-normal text-slate-400">(সরানো)</span>}
                    </td>
                    <td className="px-3 py-2 text-right">{fmt(r.meals)}</td>
                    <td className="px-3 py-2 text-right">{money(r.mealCost)}</td>
                    <td className="px-3 py-2 text-right">{money(r.utility)}</td>
                    <td className="px-3 py-2 text-right font-medium">{money(r.mealCost + r.utility)}</td>
                    <td className={`px-3 py-2 text-right ${colorOf(r.carry)}`}>{signedMoney(r.carry)}</td>
                    <td className="px-3 py-2 text-right">{money(r.deposit)}</td>
                    <td className={`px-4 py-2 text-right font-semibold ${colorOf(r.balance)}`}>{signedMoney(r.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="px-4 py-3 text-xs text-slate-500">
              ব্যালেন্স = আগের ব্যালেন্স + এই মাসের জমা − (মিলের খরচ + utility বিল)। <span className="text-red-600">লাল (−)</span> মানে পরিশোধ করতে হবে, <span className="text-emerald-700">সবুজ (+)</span> মানে অগ্রিম বা পাওনা। Utility বিল সক্রিয় সদস্যদের মধ্যে সমান ভাগ হয়।
            </p>
          </section>

          {/* Meal rate-এর ধারা */}
          {report.trend.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="font-semibold">Meal rate-এর ধারা</h2>
              <div className="mt-4 flex h-40 items-end gap-3">
                {report.trend.map((t) => (
                  <div key={t.label} className="flex flex-1 flex-col items-center justify-end gap-1">
                    <span className="text-xs font-medium text-slate-700">{money(Math.round(t.rate))}</span>
                    <div
                      className={`w-full max-w-14 rounded-t-md ${t.current ? "bg-emerald-300" : "bg-emerald-600"}`}
                      style={{ height: `${Math.max(6, (t.rate / report!.trendMax) * 100)}%` }}
                    />
                    <span className="text-xs text-slate-500">{t.label}{t.current ? "*" : ""}</span>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-500">* চলতি মাসের আনুমানিক rate; আগের মাসগুলো চূড়ান্ত।</p>
            </section>
          )}
        </>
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
                    <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${s.cls}`}>{s.text}</span>
                  </div>
                  {m.status === "ACTIVE" && !isCurrent && (
                    <form action={setActiveMessAction}>
                      <input type="hidden" name="messId" value={m.messId} />
                      <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50">Open</button>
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

// ------------------------------------------------------------
// চলতি মাসের সব হিসাব একবারে বের করে
// ------------------------------------------------------------
async function loadReport(messId: string, myMembershipId: string) {
  const today = dhakaToday();
  const { year, month } = today;
  const prevYm = shiftMonth(year, month, -1);
  const counted = { in: [...COUNTED_STATUSES] };

  const [messMonth, prevMonth, activeCount, trendMonths] = await Promise.all([
    prisma.messMonth.findUnique({ where: { messId_year_month: { messId, year, month } } }),
    prisma.messMonth.findUnique({ where: { messId_year_month: { messId, year: prevYm.year, month: prevYm.month } } }),
    prisma.membership.count({ where: { messId, status: "ACTIVE" } }),
    prisma.messMonth.findMany({
      where: { messId, status: "CLOSED", mealRate: { not: null } },
      orderBy: [{ year: "desc" }, { month: "desc" }],
      take: 5,
    }),
  ]);

  const monthId = messMonth?.id;
  const [mealGroups, depGroups, marketAgg, utilAgg, prevSummaries, members] = await Promise.all([
    maybe(monthId, () =>
      prisma.meal.groupBy({
        by: ["membershipId"],
        where: { messId, monthId, status: counted },
        _sum: { breakfast: true, lunch: true, dinner: true, guestBreakfast: true, guestLunch: true, guestDinner: true },
      })
    ),
    maybe(monthId, () =>
      prisma.deposit.groupBy({ by: ["membershipId"], where: { messId, monthId, status: counted }, _sum: { amount: true } })
    ),
    monthId ? prisma.marketEntry.aggregate({ where: { messId, monthId, status: counted }, _sum: { amount: true } }) : Promise.resolve(null),
    monthId ? prisma.utilityBill.aggregate({ where: { messId, monthId, status: counted }, _sum: { amount: true } }) : Promise.resolve(null),
    maybe(prevMonth && prevMonth.status === "CLOSED", () =>
      prisma.memberMonthSummary.findMany({ where: { monthId: prevMonth!.id } })
    ),
    prisma.membership.findMany({
      where: {
        messId,
        OR: [
          { status: "ACTIVE" },
          ...(monthId ? [{ meals: { some: { monthId } } }, { deposits: { some: { monthId } } }] : []),
        ],
      },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const mealsBy = new Map<string, number>();
  for (const g of mealGroups) {
    const s = g._sum;
    mealsBy.set(
      g.membershipId,
      num(s.breakfast) + num(s.lunch) + num(s.dinner) + num(s.guestBreakfast) + num(s.guestLunch) + num(s.guestDinner)
    );
  }
  const depositBy = new Map(depGroups.map((g) => [g.membershipId, num(g._sum.amount)]));
  const carryBy = new Map(prevSummaries.map((s) => [s.membershipId, Number(s.balance)]));

  const market = num(marketAgg?._sum.amount);
  const utility = num(utilAgg?._sum.amount);
  const totalMeals = [...mealsBy.values()].reduce((s, v) => s + v, 0);
  const rate = totalMeals > 0 ? market / totalMeals : 0;
  const utilityShare = activeCount > 0 ? utility / activeCount : 0;

  const rows = members.map((m) => {
    const isActive = m.status === "ACTIVE";
    const meals = mealsBy.get(m.id) ?? 0;
    const mealCost = meals * rate;
    const util = isActive ? utilityShare : 0;
    const deposit = depositBy.get(m.id) ?? 0;
    const carry = carryBy.get(m.id) ?? 0;
    return {
      id: m.id,
      name: m.user.name,
      isMe: m.id === myMembershipId,
      isActive,
      meals,
      mealCost,
      utility: util,
      deposit,
      carry,
      balance: carry + deposit - mealCost - util,
    };
  });

  const totalDeposit = rows.reduce((s, r) => s + r.deposit, 0);
  const totalCarry = rows.reduce((s, r) => s + r.carry, 0);
  const missBalance = totalDeposit + totalCarry - market - utility;

  let prevNote = "";
  if (prevMonth && prevMonth.status !== "CLOSED") {
    prevNote = "গত মাসের হিসাব এখনও বন্ধ করা হয়নি, তাই তার ব্যালেন্স এখানে ধরা হয়নি।";
  }

  const trend = [...trendMonths]
    .reverse()
    .map((t) => ({ label: monthShort.format(new Date(Date.UTC(t.year, t.month - 1, 1))), rate: Number(t.mealRate), current: false }));
  if (rate > 0) trend.push({ label: monthShort.format(new Date(Date.UTC(year, month - 1, 1))), rate, current: true });
  const trendMax = Math.max(1, ...trend.map((t) => t.rate));

  return {
    year, month, activeCount, market, utility, utilityShare, totalMeals, rate,
    totalDeposit, totalCarry, missBalance, rows, prevNote, trend, trendMax,
  };
}
