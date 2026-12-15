import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireActiveMembership } from "@/lib/tenant";
import { canEdit, isAdmin } from "@/lib/permissions";
import {
  daysInMonth, dhakaToday, isFutureMonth, monthKey, monthLabel,
  parseMonthParam, shiftMonth, toDateStr,
} from "@/lib/dates";
import { COUNTED_STATUSES, fmt } from "@/lib/meals";
import { money } from "@/lib/money";
import AddMarketButton from "@/components/market/AddMarketButton";
import MarketRowActions from "@/components/market/MarketRowActions";
import ReportIssueButton from "@/components/issues/ReportIssueButton";

export const metadata = { title: "Market Sheet" };
export const revalidate = 60;

const shortDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", weekday: "short", timeZone: "UTC" });

export default async function MarketPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { membership } = await requireActiveMembership();
  const sp = await searchParams;
  const today = dhakaToday();

  const ym = parseMonthParam(sp.month) ?? { year: today.year, month: today.month };
  if (isFutureMonth(ym.year, ym.month, today)) redirect("/market");
  const { year, month } = ym;

  const messId = membership.messId;
  const isCurrent = year === today.year && month === today.month;
  const prevYm = shiftMonth(year, month, -1);
  const nextYm = shiftMonth(year, month, 1);
  const canGoNext = !isFutureMonth(nextYm.year, nextYm.month, today);

  const messMonth = await prisma.messMonth.findUnique({
    where: { messId_year_month: { messId, year, month } },
  });
  const closed = messMonth?.status === "CLOSED";

  const [entries, mealAgg, members] = await Promise.all([
    messMonth
      ? prisma.marketEntry.findMany({
          where: { messId, monthId: messMonth.id, status: { in: [...COUNTED_STATUSES] } },
          include: { shopper: { include: { user: { select: { name: true } } } } },
          orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        })
      : Promise.resolve([]),
    messMonth
      ? prisma.meal.aggregate({
          where: { messId, monthId: messMonth.id, status: { in: [...COUNTED_STATUSES] } },
          _sum: { breakfast: true, lunch: true, dinner: true, guestBreakfast: true, guestLunch: true, guestDinner: true },
        })
      : Promise.resolve(null),
    prisma.membership.findMany({
      where: { messId, status: "ACTIVE" },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const activeMembers = members.map((m) => ({ id: m.id, name: m.user.name }));

  let total = 0;
  const byShopper = new Map<string, { name: string; count: number; sum: number }>();
  for (const e of entries) {
    const a = Number(e.amount);
    total += a;
    const key = e.shopperId ?? "none";
    const name = e.shopper?.user.name ?? "নির্দিষ্ট নয়";
    const cur = byShopper.get(key) ?? { name, count: 0, sum: 0 };
    cur.count += 1;
    cur.sum += a;
    byShopper.set(key, cur);
  }
  const myTotal = byShopper.get(membership.id)?.sum ?? 0;

  const totalMeals = mealAgg
    ? Object.values(mealAgg._sum).reduce<number>((s, v) => s + Number(v ?? 0), 0)
    : 0;
  const storedRate = messMonth?.mealRate !== null && messMonth?.mealRate !== undefined ? Number(messMonth.mealRate) : null;
  const rate = closed && storedRate !== null ? storedRate : totalMeals > 0 ? total / totalMeals : null;

  const editable = canEdit(membership.role) && !closed && (messMonth !== null || isCurrent);
  const admin = isAdmin(membership.role);
  const minDate = toDateStr(year, month, 1);
  const maxDate = toDateStr(year, month, isCurrent ? today.day : daysInMonth(year, month));
  const todayStr = toDateStr(today.year, today.month, today.day);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Market Sheet</h1>
          <p className="mt-1 text-slate-600">{membership.mess.name} · দৈনিক বাজারের খরচ</p>
          {membership.role === "COMMENTOR" && (
            <div className="mt-3">
              <ReportIssueButton
                label="⚠ সমস্যা জানান"
                members={activeMembers}
                selfId={membership.id}
                defaultType="OTHER"
                lockType
                maxDate={todayStr}
              />
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/market?month=${monthKey(prevYm.year, prevYm.month)}`} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-50">←</Link>
          <span className="min-w-36 text-center font-semibold">{monthLabel(year, month)}</span>
          {canGoNext ? (
            <Link href={`/market?month=${monthKey(nextYm.year, nextYm.month)}`} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-50">→</Link>
          ) : (
            <span className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-300">→</span>
          )}
          <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${closed ? "bg-slate-200 text-slate-700" : "bg-emerald-100 text-emerald-800"}`}>
            {closed ? "CLOSED" : "OPEN"}
          </span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">মোট বাজার খরচ</p>
          <p className="mt-1 text-2xl font-bold">{money(total)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">এন্ট্রির সংখ্যা</p>
          <p className="mt-1 text-2xl font-bold">{entries.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">আপনি বাজার করেছেন</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{money(myTotal)}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-xs text-emerald-900/70">{closed ? "Meal rate (চূড়ান্ত)" : "আনুমানিক Meal rate"}</p>
          <p className="mt-1 text-2xl font-bold text-emerald-800">{rate !== null ? money(Math.round(rate * 100) / 100) : "—"}</p>
          <p className="mt-0.5 text-[11px] text-emerald-900/70">মোট মিল {fmt(totalMeals)}</p>
        </div>
      </div>
      <p className="text-xs text-slate-500">
        Meal rate = মোট বাজার খরচ ÷ মোট মিল (guest সহ)। ইউটিলিটি বিল মিলের হিসাবে ধরা হয় না, আলাদাভাবে সবার মধ্যে সমান ভাগ হয়।
        {closed ? "" : " মাস বন্ধ করার সময় চূড়ান্ত rate নির্ধারিত হবে।"}
      </p>

      {!messMonth && !isCurrent && (
        <p className="rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-600">এই মাসে কোনো ডেটা নেই।</p>
      )}
      {closed && (
        <p className="rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-600">
          এই মাসের হিসাব বন্ধ করা হয়েছে, তাই কোনো এন্ট্রি বদলানো যাবে না।
        </p>
      )}

      {byShopper.size > 0 && (
        <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-xs text-slate-500">
                <th className="px-4 py-2 text-left font-medium">বাজারকারী</th>
                <th className="px-4 py-2 text-right font-medium">বার</th>
                <th className="px-4 py-2 text-right font-medium">মোট খরচ</th>
              </tr>
            </thead>
            <tbody>
              {[...byShopper.values()].sort((a, b) => b.sum - a.sum).map((s) => (
                <tr key={s.name} className="border-t border-slate-100">
                  <td className="px-4 py-2 font-medium">{s.name}</td>
                  <td className="px-4 py-2 text-right">{s.count}</td>
                  <td className="px-4 py-2 text-right font-semibold">{money(s.sum)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">বাজারের তালিকা</h2>
          {editable && (
            <AddMarketButton
              members={activeMembers}
              defaultShopperId={activeMembers.some((m) => m.id === membership.id) ? membership.id : undefined}
              defaultDate={maxDate}
              minDate={minDate}
              maxDate={maxDate}
            />
          )}
        </div>

        {entries.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">এই মাসে এখনও কোনো বাজারের এন্ট্রি নেই।</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-xs text-slate-500">
                  <th className="py-2 pr-4 text-left font-medium">তারিখ</th>
                  <th className="py-2 pr-4 text-left font-medium">বাজারকারী</th>
                  <th className="py-2 pr-4 text-left font-medium">কী কেনা হয়েছে</th>
                  <th className="py-2 pr-4 text-right font-medium">খরচ</th>
                  {editable && <th className="py-2 text-right font-medium" />}
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => {
                  const pending = e.status === "PENDING_DELETE";
                  const dateStr = toDateStr(e.date.getUTCFullYear(), e.date.getUTCMonth() + 1, e.date.getUTCDate());
                  return (
                    <tr key={e.id} className={`border-t border-slate-100 ${pending ? "bg-yellow-100 ring-1 ring-inset ring-yellow-400" : ""}`}>
                      <td className="py-2 pr-4 whitespace-nowrap">{shortDate.format(e.date)}</td>
                      <td className="py-2 pr-4 font-medium">{e.shopper?.user.name ?? <span className="font-normal text-slate-400">—</span>}</td>
                      <td className="py-2 pr-4 text-slate-600">
                        {e.description ?? ""}
                        {pending && (
                          <span className="ml-2 rounded-full bg-yellow-200 px-2 py-0.5 text-xs font-medium text-yellow-900">ডিলিট অনুরোধ অপেক্ষমাণ</span>
                        )}
                      </td>
                      <td className="py-2 pr-4 text-right font-semibold">{money(Number(e.amount))}</td>
                      {editable && (
                        <td className="py-2 text-right">
                          {!pending && (
                            <MarketRowActions
                              entry={{ id: e.id, shopperId: e.shopperId, date: dateStr, amount: Number(e.amount), description: e.description }}
                              members={activeMembers}
                              isAdmin={admin}
                              minDate={minDate}
                              maxDate={maxDate}
                            />
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold">
                  <td className="py-2 pr-4" colSpan={3}>মোট</td>
                  <td className="py-2 pr-4 text-right">{money(total)}</td>
                  {editable && <td />}
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
