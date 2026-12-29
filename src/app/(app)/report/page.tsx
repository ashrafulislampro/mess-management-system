import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireActiveMembership } from "@/lib/tenant";
import { monthLabel, monthKey } from "@/lib/dates";
import ReportPrintView from "@/components/reports/ReportPrintView";

export const metadata = { title: "Reports" };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { membership } = await requireActiveMembership();
  const sp = await searchParams;
  const messId = membership.messId;

  const months = await prisma.messMonth.findMany({
    where: { messId, status: "CLOSED" },
    orderBy: [{ year: "desc" }, { month: "desc" }],
  });

  const selectedMonth = sp.month
    ? months.find((m) => monthKey(m.year, m.month) === sp.month)
    : months[0];

  const summaryRows = selectedMonth
    ? await prisma.memberMonthSummary.findMany({
        where: { monthId: selectedMonth.id },
        include: { membership: { include: { user: { select: { name: true } } } } },
        orderBy: { createdAt: "asc" },
      })
    : [];

  // Decimal অবজেক্ট Client Component-এ পাঠানো যায় না, তাই সংখ্যায় বদলে নেওয়া
  const summaries = summaryRows.map((s) => ({
    id: s.id,
    name: s.membership.user.name,
    totalMeals: Number(s.totalMeals),
    mealCost: Number(s.mealCost),
    utilityShare: Number(s.utilityShare),
    totalCost: Number(s.totalCost),
    carryIn: Number(s.carryIn),
    totalDeposit: Number(s.totalDeposit),
    balance: Number(s.balance),
  }));

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <h1 className="text-2xl font-bold">Reports</h1>
        <p className="mt-1 text-slate-600">বন্ধ করা মাসের চূড়ান্ত হিসাব দেখুন ও প্রিন্ট করুন।</p>
      </div>

      {months.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          এখনও কোনো বন্ধ করা মাস নেই। Month Close থেকে মাস বন্ধ করলে এখানে রিপোর্ট দেখা যাবে।
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2 print:hidden">
            {months.map((m) => (
              <Link
                key={m.id}
                href={`/report?month=${monthKey(m.year, m.month)}`}
                className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                  selectedMonth?.id === m.id
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {monthLabel(m.year, m.month)}
              </Link>
            ))}
          </div>

          {selectedMonth && (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-emerald-600 px-3 py-1 text-sm font-medium text-white print:hidden">
                  {monthLabel(selectedMonth.year, selectedMonth.month)}
                </span>
                <h2 className="font-semibold text-slate-700 print:hidden">
                  {monthLabel(selectedMonth.year, selectedMonth.month)} — চূড়ান্ত রিপোর্ট
                </h2>
              </div>
              <ReportPrintView
                summaries={summaries}
                messName={membership.mess.name}
                messAddress={membership.mess.address || "ঠিকানা দেওয়া হয়নি"}
                monthLabel={monthLabel(selectedMonth.year, selectedMonth.month)}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
