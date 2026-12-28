import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireActiveMembership } from "@/lib/tenant";
import { canEdit, isAdmin } from "@/lib/permissions";
import { dhakaToday, isFutureMonth, monthKey, monthLabel, parseMonthParam, shiftMonth, toDateStr } from "@/lib/dates";
import { COUNTED_STATUSES } from "@/lib/meals";
import { money } from "@/lib/money";
import AddUtilityButton from "@/components/utilities/AddUtilityButton";
import UtilityRowActions from "@/components/utilities/UtilityRowActions";
import UtilityPaymentRowActions from "@/components/utilities/UtilityPaymentRowActions";
import ReportIssueButton from "@/components/issues/ReportIssueButton";

export const metadata = { title: "Utility Bills" };
export const revalidate = 60;

export default async function UtilitiesPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { membership } = await requireActiveMembership();
  const sp = await searchParams;
  const today = dhakaToday();

  const ym = parseMonthParam(sp.month) ?? { year: today.year, month: today.month };
  if (isFutureMonth(ym.year, ym.month, today)) redirect("/utilities");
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

  const [bills, activeCount, closedSummary, members, utilityPayments] = await Promise.all([
    messMonth
      ? prisma.utilityBill.findMany({
          where: { messId, monthId: messMonth.id, status: { in: [...COUNTED_STATUSES] } },
          orderBy: { createdAt: "asc" },
        })
      : Promise.resolve([]),
    prisma.membership.count({ where: { messId, status: "ACTIVE" } }),
    closed && messMonth ? prisma.memberMonthSummary.findFirst({ where: { monthId: messMonth.id } }) : Promise.resolve(null),
    prisma.membership.findMany({
      where: { messId, status: "ACTIVE" },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    }),
    messMonth ? prisma.utilityPayment.findMany({ where: { messId, monthId: messMonth.id } }) : Promise.resolve([]),
  ]);

  const total = bills.reduce((s, b) => s + Number(b.amount), 0);
  const share =
    closed && closedSummary
      ? Number(closedSummary.utilityShare)
      : activeCount > 0
      ? Math.round((total / activeCount) * 100) / 100
      : 0;

  const editable = canEdit(membership.role) && !closed && (messMonth !== null || isCurrent);
  const admin = isAdmin(membership.role);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Utility Bills</h1>
          <p className="mt-1 text-slate-600">{membership.mess.name} · গ্যাস, বুয়া, ইন্টারনেট ইত্যাদি</p>
          {membership.role === "COMMENTOR" && (
            <div className="mt-3">
              <ReportIssueButton
                label="⚠ সমস্যা জানান"
                members={members.map((m) => ({ id: m.id, name: m.user.name }))}
                selfId={membership.id}
                defaultType="OTHER"
                lockType
                maxDate={toDateStr(today.year, today.month, today.day)}
              />
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/utilities?month=${monthKey(prevYm.year, prevYm.month)}`} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-50">←</Link>
          <span className="min-w-36 text-center font-semibold">{monthLabel(year, month)}</span>
          {canGoNext ? (
            <Link href={`/utilities?month=${monthKey(nextYm.year, nextYm.month)}`} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-50">→</Link>
          ) : (
            <span className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-300">→</span>
          )}
          <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${closed ? "bg-slate-200 text-slate-700" : "bg-emerald-100 text-emerald-800"}`}>
            {closed ? "CLOSED" : "OPEN"}
          </span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">মোট ইউটিলিটি বিল</p>
          <p className="mt-1 text-2xl font-bold">{money(total)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">সক্রিয় সদস্য</p>
          <p className="mt-1 text-2xl font-bold">{activeCount}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-xs text-emerald-900/70">প্রত্যেকের ভাগ</p>
          <p className="mt-1 text-2xl font-bold text-emerald-800">{money(share)}</p>
        </div>
      </div>
      <p className="text-xs text-slate-500">
        সব বিল সক্রিয় সদস্যদের মধ্যে সমান ভাগ হয়।
        {closed ? " এই মাস বন্ধ হওয়ার সময় যে ভাগ নির্ধারিত হয়েছিল, সেটি দেখানো হচ্ছে।" : " মাস বন্ধ করার সময় সদস্যসংখ্যা অনুযায়ী চূড়ান্ত ভাগ নির্ধারিত হবে।"}
      </p>

      {!messMonth && !isCurrent && (
        <p className="rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-600">এই মাসে কোনো ডেটা নেই।</p>
      )}
      {closed && (
        <p className="rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-600">
          এই মাসের হিসাব বন্ধ করা হয়েছে, তাই কোনো বিল বদলানো যাবে না।
        </p>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">বিলের তালিকা</h2>
          {editable && <AddUtilityButton year={year} month={month} />}
        </div>

        {bills.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">এই মাসে এখনও কোনো বিল যোগ করা হয়নি।</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-xs text-slate-500">
                  <th className="py-2 pr-4 text-left font-medium">বিল</th>
                  <th className="py-2 pr-4 text-left font-medium">নোট</th>
                  <th className="py-2 pr-4 text-right font-medium">পরিমাণ</th>
                  {editable && <th className="py-2 text-right font-medium" />}
                </tr>
              </thead>
              <tbody>
                {bills.map((b) => {
                  const pending = b.status === "PENDING_DELETE";
                  return (
                    <tr key={b.id} className={`border-t border-slate-100 ${pending ? "bg-yellow-100 ring-1 ring-inset ring-yellow-400" : ""}`}>
                      <td className="py-2 pr-4 font-medium">{b.title}</td>
                      <td className="py-2 pr-4 text-slate-600">
                        {b.note ?? ""}
                        {pending && (
                          <span className="ml-2 rounded-full bg-yellow-200 px-2 py-0.5 text-xs font-medium text-yellow-900">ডিলিট অনুরোধ অপেক্ষমাণ</span>
                        )}
                      </td>
                      <td className="py-2 pr-4 text-right font-semibold">{money(Number(b.amount))}</td>
                      {editable && (
                        <td className="py-2 text-right">
                          {!pending && (
                            <UtilityRowActions
                              bill={{ id: b.id, title: b.title, amount: Number(b.amount), note: b.note }}
                              year={year}
                              month={month}
                              isAdmin={admin}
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
                  <td className="py-2 pr-4" colSpan={2}>মোট</td>
                  <td className="py-2 pr-4 text-right">{money(total)}</td>
                  {editable && <td />}
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">সদস্যদের ইউটিলিটি বিল জমা</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="text-xs text-slate-500">
                <th className="py-2 pr-4 text-left font-medium">সদস্য</th>
                <th className="py-2 pr-4 text-right font-medium">পরিমাণ</th>
                <th className="py-2 text-right font-medium">স্ট্যাটাস</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const mPayments = utilityPayments
                  .filter((p) => p.membershipId === m.id)
                  .map((p) => ({ id: p.id, amount: Number(p.amount), paidAt: p.paidAt }));

                return (
                  <tr key={m.id} className="border-t border-slate-100">
                    <td className="py-2 pr-4 font-medium">{m.user.name}</td>
                    <td className="py-2 pr-4 text-right">{money(share)}</td>
                    <td className="py-2 text-right">
                      <UtilityPaymentRowActions
                        year={year}
                        month={month}
                        member={{ id: m.id, name: m.user.name }}
                        totalShare={share}
                        payments={mPayments}
                        editable={editable}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
