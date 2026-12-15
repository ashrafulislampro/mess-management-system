import ReportIssueButton from "@/components/issues/ReportIssueButton";
import DatePicker from "@/components/meals/DatePicker";
import DayMealForm, { type DayMember } from "@/components/meals/DayMealForm";
import {
  dateLabel,
  daysInMonth,
  dhakaToday,
  isFutureMonth,
  monthKey,
  monthLabel,
  parseDateStr,
  parseMonthParam,
  shiftMonth,
  toDateStr,
} from "@/lib/dates";
import {
  COUNTED_STATUSES,
  fmt,
  guestTotal,
  mealTotal,
  toMealValues,
  type MealValues,
} from "@/lib/meals";
import { canEdit, isAdmin } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { requireActiveMembership } from "@/lib/tenant";
import Link from "next/link";
import { redirect } from "next/navigation";

export const metadata = { title: "Meal Sheet" };
export const revalidate = 60;

type Cell = {
  id: string;
  status: "ACTIVE" | "PENDING_DELETE";
  values: MealValues;
};

export default async function MealsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; date?: string }>;
}) {
  const { membership } = await requireActiveMembership();
  const sp = await searchParams;
  const today = dhakaToday();

  const dateParam = parseDateStr(sp.date);
  const ym =
    parseMonthParam(sp.month) ??
    (dateParam
      ? { year: dateParam.year, month: dateParam.month }
      : { year: today.year, month: today.month });
  if (isFutureMonth(ym.year, ym.month, today)) redirect("/meals");

  const { year, month } = ym;
  const messId = membership.messId;
  const isCurrent = year === today.year && month === today.month;
  const totalDays = daysInMonth(year, month);

  const selectedDay =
    dateParam && dateParam.year === year && dateParam.month === month
      ? dateParam.day
      : isCurrent
        ? today.day
        : null;

  const messMonth = await prisma.messMonth.findUnique({
    where: { messId_year_month: { messId, year, month } },
  });
  const closed = messMonth?.status === "CLOSED";

  const [members, mealRows] = await Promise.all([
    prisma.membership.findMany({
      where: {
        messId,
        OR: [
          { status: "ACTIVE" },
          ...(messMonth
            ? [{ meals: { some: { monthId: messMonth.id } } }]
            : []),
        ],
      },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    }),
    messMonth
      ? prisma.meal.findMany({
          where: {
            messId,
            monthId: messMonth.id,
            status: { in: [...COUNTED_STATUSES] },
          },
        })
      : Promise.resolve([]),
  ]);

  // membershipId -> day -> cell
  const grid = new Map<string, Map<number, Cell>>();
  for (const r of mealRows) {
    const day = r.date.getUTCDate();
    const inner = grid.get(r.membershipId) ?? new Map<number, Cell>();
    inner.set(day, {
      id: r.id,
      status: r.status as Cell["status"],
      values: toMealValues(r),
    });
    grid.set(r.membershipId, inner);
  }

  const memberTotals = new Map<string, number>();
  const dayTotals = new Array<number>(totalDays + 1).fill(0);
  let grandTotal = 0;
  let grandGuest = 0;
  for (const [mid, inner] of grid) {
    let t = 0;
    for (const [day, cell] of inner) {
      const x = mealTotal(cell.values);
      t += x;
      dayTotals[day] += x;
      grandGuest += guestTotal(cell.values);
    }
    memberTotals.set(mid, t);
    grandTotal += t;
  }
  const myTotal = memberTotals.get(membership.id) ?? 0;

  // নেভিগেশন
  const prev = shiftMonth(year, month, -1);
  const next = shiftMonth(year, month, 1);
  const canGoNext = !isFutureMonth(next.year, next.month, today);

  // day entry
  const editable =
    canEdit(membership.role) && !closed && (messMonth !== null || isCurrent);
  const dayMembers: DayMember[] = [];
  if (editable && selectedDay) {
    for (const m of members.filter((x) => x.status === "ACTIVE")) {
      const cell = grid.get(m.id)?.get(selectedDay);
      dayMembers.push({
        membershipId: m.id,
        name: m.user.name,
        mealId: cell?.id ?? null,
        status: cell?.status ?? null,
        values: cell?.values ?? {
          breakfast: 0,
          lunch: 0,
          dinner: 0,
          guestBreakfast: 0,
          guestLunch: 0,
          guestDinner: 0,
        },
      });
    }
  }

  const monthStart = toDateStr(year, month, 1);
  const monthEnd = toDateStr(year, month, isCurrent ? today.day : totalDays);
  const dayNumbers = Array.from({ length: totalDays }, (_, i) => i + 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Meal Sheet</h1>
          <p className="mt-1 text-slate-600">{membership.mess.name}</p>
          {membership.role === "COMMENTOR" && (
            <div className="mt-3">
              <ReportIssueButton
                label="⚠ মিলে ভুল দেখছেন? জানান"
                members={members
                  .filter((m) => m.status === "ACTIVE")
                  .map((m) => ({ id: m.id, name: m.user.name }))}
                selfId={membership.id}
                defaultType="MEAL"
                lockType
                defaultMembershipId={membership.id}
                defaultDate={
                  selectedDay
                    ? toDateStr(year, month, selectedDay)
                    : toDateStr(today.year, today.month, today.day)
                }
                maxDate={toDateStr(today.year, today.month, today.day)}
              />
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/meals?month=${monthKey(prev.year, prev.month)}`}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-50"
          >
            ←
          </Link>
          <span className="min-w-36 text-center font-semibold">
            {monthLabel(year, month)}
          </span>
          {canGoNext ? (
            <Link
              href={`/meals?month=${monthKey(next.year, next.month)}`}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-50"
            >
              →
            </Link>
          ) : (
            <span className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-300">
              →
            </span>
          )}
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${closed ? "bg-slate-200 text-slate-700" : "bg-emerald-100 text-emerald-800"}`}
          >
            {closed ? "CLOSED" : "OPEN"}
          </span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">মোট মিল (guest সহ)</p>
          <p className="mt-1 text-2xl font-bold">{fmt(grandTotal)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">তার মধ্যে guest মিল</p>
          <p className="mt-1 text-2xl font-bold">{fmt(grandGuest)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">আপনার মিল</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {fmt(myTotal)}
          </p>
        </div>
      </div>

      {!messMonth && !isCurrent && (
        <p className="rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-600">
          এই মাসে কোনো ডেটা নেই।
        </p>
      )}
      {closed && (
        <p className="rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-600">
          এই মাসের হিসাব বন্ধ করা হয়েছে, তাই কোনো এন্ট্রি বদলানো যাবে না।
        </p>
      )}

      {/* মাসিক grid */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 text-xs text-slate-500">
              <th className="sticky left-0 z-10 min-w-36 bg-slate-50 px-3 py-2 text-left font-medium">
                Member
              </th>
              {dayNumbers.map((d) => {
                const sel = d === selectedDay;
                const isToday = isCurrent && d === today.day;
                const cls = `block px-1.5 py-2 text-center ${sel ? "bg-emerald-600 font-bold text-white" : isToday ? "font-bold text-emerald-700" : ""}`;
                const future = isCurrent && d > today.day;
                return (
                  <th key={d} className="p-0 font-medium">
                    {editable && !future ? (
                      <Link
                        href={`/meals?date=${toDateStr(year, month, d)}`}
                        className={`${cls} hover:bg-emerald-50`}
                      >
                        {d}
                      </Link>
                    ) : (
                      <span className={cls}>{d}</span>
                    )}
                  </th>
                );
              })}
              <th className="px-3 py-2 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id} className="border-t border-slate-100">
                <td className="sticky left-0 z-10 bg-white px-3 py-2 font-medium">
                  {m.user.name}
                  {m.status !== "ACTIVE" && (
                    <span className="ml-1 text-xs font-normal text-slate-400">
                      (সরানো)
                    </span>
                  )}
                </td>
                {dayNumbers.map((d) => {
                  const cell = grid.get(m.id)?.get(d);
                  if (!cell) {
                    // আজ ও আগের দিনে এন্ট্রি না থাকলে 0, ভবিষ্যতের দিনে আগের মতো ·
                    const isFuture = isCurrent && d > today.day;
                    return (
                      <td
                        key={d}
                        className={`px-1.5 py-2 text-center ${d === selectedDay ? "bg-emerald-50" : ""} ${isFuture ? "text-slate-300" : "text-slate-800"}`}
                      >
                        {isFuture ? "·" : "0"}
                      </td>
                    );
                  }
                  const v = cell.values;
                  const tip = `B ${fmt(v.breakfast)} · L ${fmt(v.lunch)} · D ${fmt(v.dinner)} · Guest ${fmt(guestTotal(v))}`;
                  return (
                    <td
                      key={d}
                      title={
                        tip +
                        (cell.status === "PENDING_DELETE"
                          ? " (ডিলিট অনুরোধ অপেক্ষমাণ)"
                          : "")
                      }
                      className={`px-1.5 py-2 text-center ${
                        cell.status === "PENDING_DELETE"
                          ? "bg-yellow-100 font-semibold text-yellow-900 ring-1 ring-inset ring-yellow-400"
                          : d === selectedDay
                            ? "bg-emerald-50"
                            : ""
                      }`}
                    >
                      {fmt(mealTotal(v))}
                    </td>
                  );
                })}
                <td className="px-3 py-2 text-right font-semibold">
                  {fmt(memberTotals.get(m.id) ?? 0)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-200 bg-slate-50 text-xs font-semibold">
              <td className="sticky left-0 z-10 bg-slate-50 px-3 py-2">
                Day total
              </td>
              {dayNumbers.map((d) => (
                <td key={d} className="px-1.5 py-2 text-center">
                  {dayTotals[d]
                    ? fmt(dayTotals[d])
                    : isCurrent && d > today.day
                      ? ""
                      : "0"}
                </td>
              ))}
              <td className="px-3 py-2 text-right">{fmt(grandTotal)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="text-xs text-slate-500">
        সংখ্যাটি ওই দিনের মোট মিল (guest সহ)। কোষের ওপর কার্সর রাখলে
        সকাল-দুপুর-রাতের ভাগ দেখা যায়। হালকা হলুদ ব্যাকগ্রাউন্ডের কোষ মানে
        ডিলিটের অনুরোধ অপেক্ষমাণ।
      </p>

      {/* দিনের এন্ট্রি */}
      {editable && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-600">তারিখ:</span>
            <DatePicker
              value={selectedDay ? toDateStr(year, month, selectedDay) : ""}
              min={monthStart}
              max={monthEnd}
            />
          </div>
          {selectedDay ? (
            <DayMealForm
              key={toDateStr(year, month, selectedDay)}
              date={toDateStr(year, month, selectedDay)}
              dateLabel={dateLabel(year, month, selectedDay)}
              members={dayMembers}
              isAdmin={isAdmin(membership.role)}
            />
          ) : (
            <p className="rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-600">
              এন্ট্রি দিতে ওপরের তারিখ বা grid-এর দিনের সংখ্যায় ক্লিক করুন।
            </p>
          )}
        </div>
      )}
    </div>
  );
}
