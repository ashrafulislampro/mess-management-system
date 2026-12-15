import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireActiveMembership } from "@/lib/tenant";
import { isAdmin } from "@/lib/permissions";
import { daysInMonth, dhakaToday, isFutureMonth, monthKey, monthLabel, parseMonthParam } from "@/lib/dates";
import { fmt } from "@/lib/meals";
import { money, signedMoney } from "@/lib/money";
import { computeMonthReport } from "@/lib/month-report";
import MonthCloseActions from "@/components/month/MonthCloseActions";

export const metadata = { title: "Month closing" };
export const revalidate = 60;

const colorOf = (n: number) => (n < 0 ? "text-red-600" : n > 0 ? "text-emerald-700" : "text-slate-500");
const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" });

type Row = {
  id: string; name: string; isActive: boolean; meals: number; mealCost: number;
  utility: number; carry: number; deposit: number; balance: number;
};

export default async function MonthClosePage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { membership } = await requireActiveMembership();
  if (!isAdmin(membership.role)) redirect("/dashboard");
  const messId = membership.messId;
  const today = dhakaToday();
  const sp = await searchParams;

  const months = await prisma.messMonth.findMany({
    where: { messId },
    orderBy: [{ year: "desc" }, { month: "desc" }],
    take: 18,
  });

  if (months.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Month closing</h1>
        <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          এখনও কোনো মাস খোলা হয়নি। প্রথম এন্ট্রি দিলে মাস নিজে থেকে তৈরি হবে।
        </p>
      </div>
    );
  }

  // ডিফল্ট: সবচেয়ে পুরোনো OPEN মাস (যেটা আগে বন্ধ করতে হবে), না থাকলে সর্বশেষ মাস
  const wanted = parseMonthParam(sp.month);
  const openAsc = months.filter((m) => m.status === "OPEN" && !isFutureMonth(m.year, m.month, today)).reverse();
  const selected =
    (wanted && months.find((m) => m.year === wanted.year && m.month === wanted.month)) || openAsc[0] || months[0];
  const label = monthLabel(selected.year, selected.month);
  const closed = selected.status === "CLOSED";

  let rows: Row[] = [];
  let info: { market: number; utility: number; totalMeals: number; rate: number; share: number } | null = null;
  const blockers: { text: string; href?: string }[] = [];
  const warnings: { text: string; href?: string }[] = [];
  let closedByName: string | null = null;

  if (closed) {
    const summaries = await prisma.memberMonthSummary.findMany({
      where: { monthId: selected.id },
      include: { membership: { include: { user: { select: { name: true } } } } },
      orderBy: { createdAt: "asc" },
    });
    rows = summaries.map((s) => ({
      id: s.membershipId,
      name: s.membership.user.name,
      isActive: s.membership.status === "ACTIVE",
      meals: Number(s.totalMeals),
      mealCost: Number(s.mealCost),
      utility: Number(s.utilityShare),
      carry: Number(s.carryIn),
      deposit: Number(s.totalDeposit),
      balance: Number(s.balance),
    }));
    const total = Number(selected.totalCost ?? 0);
    info = {
      market: 0,
      utility: 0,
      totalMeals: Number(selected.totalMeals ?? 0),
      rate: Number(selected.mealRate ?? 0),
      share: rows[0]?.utility ?? 0,
    };
    // মোট বাজার ও utility আলাদাভাবে সংরক্ষিত নেই, তাই এন্ট্রি থেকে যোগ করে দেখানো হয়
    const [mk, ut] = await Promise.all([
      prisma.marketEntry.aggregate({ where: { messId, monthId: selected.id, status: { in: ["ACTIVE", "PENDING_DELETE"] } }, _sum: { amount: true } }),
      prisma.utilityBill.aggregate({ where: { messId, monthId: selected.id, status: { in: ["ACTIVE", "PENDING_DELETE"] } }, _sum: { amount: true } }),
    ]);
    info.market = Number(mk._sum.amount ?? 0);
    info.utility = Number(ut._sum.amount ?? 0);
    if (info.market + info.utility === 0 && total > 0) info.market = total;
    if (selected.closedById) {
      const u = await prisma.user.findUnique({ where: { id: selected.closedById }, select: { name: true } });
      closedByName = u?.name ?? null;
    }
  } else {
    const report = await computeMonthReport(messId, selected.year, selected.month, selected.id);
    rows = report.rows;
    info = { market: report.market, utility: report.utility, totalMeals: report.totalMeals, rate: report.rate, share: report.utilityShare };

    if (isFutureMonth(selected.year, selected.month, today)) {
      blockers.push({ text: "ভবিষ্যতের মাস বন্ধ করা যায় না।" });
    }
    if (report.carryInfo.earlierOpen) {
      const e = report.carryInfo.earlierOpen;
      blockers.push({
        text: `আগে পুরোনো মাস (${monthLabel(e.year, e.month)}) বন্ধ করুন, নইলে ব্যালেন্স carry forward হবে না।`,
        href: `/month-close?month=${monthKey(e.year, e.month)}`,
      });
    }
    if (report.pendingDeletes > 0) {
      blockers.push({ text: `${report.pendingDeletes}টি ডিলিট-অনুরোধ অপেক্ষমাণ। আগে সেগুলোর সিদ্ধান্ত নিন।`, href: "/approvals" });
    }
    if (report.totalMeals === 0 && report.market > 0) {
      blockers.push({ text: "এই মাসে কোনো মিল নেই, কিন্তু বাজার খরচ আছে। Meal rate হিসাব করা যাচ্ছে না।" });
    }

    const isCurrent = selected.year === today.year && selected.month === today.month;
    if (isCurrent && today.day < daysInMonth(selected.year, selected.month)) {
      warnings.push({
        text: `মাস এখনও শেষ হয়নি (আজ ${today.day} তারিখ)। বন্ধ করলে বাকি দিনের কোনো এন্ট্রি দেওয়া যাবে না।`,
      });
    }
    const openIssues = await prisma.issue.count({ where: { messId, status: "OPEN", type: { in: ["MEAL", "DEPOSIT", "OTHER"] } } });
    if (openIssues > 0) {
      warnings.push({ text: `${openIssues}টি সমস্যা (Issue) এখনও চলমান। বন্ধ করার আগে দেখে নিন।`, href: "/issues" });
    }
  }

  const laterClosed = closed && months.some((m) => m.status === "CLOSED" && (m.year > selected.year || (m.year === selected.year && m.month > selected.month)));

  const totals = rows.reduce(
    (t, r) => ({
      meals: t.meals + r.meals, mealCost: t.mealCost + r.mealCost, utility: t.utility + r.utility,
      carry: t.carry + r.carry, deposit: t.deposit + r.deposit, balance: t.balance + r.balance,
    }),
    { meals: 0, mealCost: 0, utility: 0, carry: 0, deposit: 0, balance: 0 }
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Month closing</h1>
        <p className="mt-1 text-slate-600">মাস শেষে হিসাব বন্ধ করলে Meal rate ও প্রত্যেকের চূড়ান্ত ব্যালেন্স সংরক্ষিত হয়ে পরের মাসে যায়।</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {months.map((m) => {
          const isSel = m.id === selected.id;
          const isClosed = m.status === "CLOSED";
          return (
            <Link
              key={m.id}
              href={`/month-close?month=${monthKey(m.year, m.month)}`}
              className={`rounded-full border px-3 py-1.5 text-sm font-medium ${isSel ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}
            >
              {monthLabel(m.year, m.month)} <span className={isSel ? "text-white/80" : isClosed ? "text-slate-400" : "text-emerald-600"}>{isClosed ? "🔒" : "●"}</span>
            </Link>
          );
        })}
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">{label}</h2>
            <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${closed ? "bg-slate-200 text-slate-700" : "bg-emerald-100 text-emerald-800"}`}>
              {closed ? "CLOSED" : "OPEN"}
            </span>
            {closed && selected.closedAt && (
              <p className="mt-1 text-xs text-slate-500">
                বন্ধ করেছেন {closedByName ?? "—"} · {when.format(selected.closedAt)}
              </p>
            )}
          </div>

          {!closed ? (
            <MonthCloseActions
              mode="close"
              year={selected.year}
              month={selected.month}
              label={label}
              rateText={info ? money(info.rate) : undefined}
              blocked={blockers[0]?.text}
              warning={warnings.map((w) => w.text).join(" ")}
            />
          ) : (
            <div className="text-right">
              {!laterClosed ? (
                <MonthCloseActions mode="reopen" year={selected.year} month={selected.month} label={label} />
              ) : (
                <p className="max-w-xs text-xs text-slate-500">পরের মাস বন্ধ থাকায় এটি আবার খোলা যাবে না। আগে পরের মাসটি খুলুন।</p>
              )}
            </div>
          )}
        </div>

        {blockers.length > 0 && (
          <ul className="mt-4 space-y-1 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {blockers.map((b) => (
              <li key={b.text}>
                ⛔ {b.text}{" "}
                {b.href && <Link href={b.href} className="font-medium underline">দেখুন →</Link>}
              </li>
            ))}
          </ul>
        )}
        {warnings.length > 0 && (
          <ul className="mt-3 space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            {warnings.map((w) => (
              <li key={w.text}>
                ⚠ {w.text}{" "}
                {w.href && <Link href={w.href} className="font-medium underline">দেখুন →</Link>}
              </li>
            ))}
          </ul>
        )}

        {info && (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-xs text-slate-500">মোট বাজার খরচ</p>
              <p className="mt-1 text-xl font-bold">{money(info.market)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-xs text-slate-500">মোট মিল (guest সহ)</p>
              <p className="mt-1 text-xl font-bold">{fmt(info.totalMeals)}</p>
            </div>
            <div className="rounded-xl bg-emerald-50 p-3">
              <p className="text-xs text-emerald-900/70">{closed ? "Meal rate (চূড়ান্ত)" : "Meal rate (এই হিসাবে)"}</p>
              <p className="mt-1 text-xl font-bold text-emerald-800">{money(info.rate)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-xs text-slate-500">Utility বিল (প্রত্যেকের ভাগ {money(info.share)})</p>
              <p className="mt-1 text-xl font-bold">{money(info.utility)}</p>
            </div>
          </div>
        )}
      </section>

      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <div className="px-4 pt-4">
          <h2 className="font-semibold">{closed ? "চূড়ান্ত হিসাব" : "বন্ধ করলে এই হিসাব সংরক্ষিত হবে"}</h2>
        </div>
        <table className="mt-3 min-w-full text-sm">
          <thead>
            <tr className="bg-slate-50 text-xs text-slate-500">
              <th className="px-4 py-2 text-left font-medium">Member</th>
              <th className="px-3 py-2 text-right font-medium">মিল</th>
              <th className="px-3 py-2 text-right font-medium">মিলের খরচ</th>
              <th className="px-3 py-2 text-right font-medium">Utility</th>
              <th className="px-3 py-2 text-right font-medium">মোট খরচ</th>
              <th className="px-3 py-2 text-right font-medium">আগের ব্যালেন্স</th>
              <th className="px-3 py-2 text-right font-medium">জমা</th>
              <th className="px-4 py-2 text-right font-medium">{closed ? "চূড়ান্ত ব্যালেন্স" : "ব্যালেন্স"}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-slate-100">
                <td className="px-4 py-2 font-medium">
                  {r.name}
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
          <tfoot>
            <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold">
              <td className="px-4 py-2">মোট</td>
              <td className="px-3 py-2 text-right">{fmt(totals.meals)}</td>
              <td className="px-3 py-2 text-right">{money(totals.mealCost)}</td>
              <td className="px-3 py-2 text-right">{money(totals.utility)}</td>
              <td className="px-3 py-2 text-right">{money(totals.mealCost + totals.utility)}</td>
              <td className="px-3 py-2 text-right">{signedMoney(totals.carry)}</td>
              <td className="px-3 py-2 text-right">{money(totals.deposit)}</td>
              <td className="px-4 py-2 text-right">{signedMoney(totals.balance)}</td>
            </tr>
          </tfoot>
        </table>
        <p className="px-4 py-3 text-xs text-slate-500">
          ব্যালেন্স = আগের ব্যালেন্স + জমা − (মিলের খরচ + utility)। <span className="text-red-600">লাল (−)</span> মানে সদস্যকে টাকা দিতে হবে, <span className="text-emerald-700">সবুজ (+)</span> মানে অগ্রিম বা পাওনা। এই ব্যালেন্স পরের মাসের "আগের ব্যালেন্স" হবে।
        </p>
      </section>
    </div>
  );
}
