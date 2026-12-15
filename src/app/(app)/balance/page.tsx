import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireActiveMembership } from "@/lib/tenant";
import { canEdit, isAdmin } from "@/lib/permissions";
import {
  daysInMonth, dhakaToday, isFutureMonth, monthKey, monthLabel,
  parseMonthParam, shiftMonth, toDateStr,
} from "@/lib/dates";
import { COUNTED_STATUSES } from "@/lib/meals";
import { money, signedMoney } from "@/lib/money";
import { loadCarry } from "@/lib/month-report";
import AddDepositButton from "@/components/balance/AddDepositButton";
import DepositRowActions from "@/components/balance/DepositRowActions";
import ReportIssueButton from "@/components/issues/ReportIssueButton";

export const metadata = { title: "Balance Sheet" };
export const revalidate = 60;

const shortDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export default async function BalancePage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; addFor?: string; amount?: string; date?: string }>;
}) {
  const { membership } = await requireActiveMembership();
  const sp = await searchParams;
  const today = dhakaToday();

  const ym = parseMonthParam(sp.month) ?? { year: today.year, month: today.month };
  if (isFutureMonth(ym.year, ym.month, today)) redirect("/balance");
  const { year, month } = ym;

  const messId = membership.messId;
  const isCurrent = year === today.year && month === today.month;
  const prevYm = shiftMonth(year, month, -1);
  const nextYm = shiftMonth(year, month, 1);
  const canGoNext = !isFutureMonth(nextYm.year, nextYm.month, today);

  const [messMonth, carryInfo] = await Promise.all([
    prisma.messMonth.findUnique({ where: { messId_year_month: { messId, year, month } } }),
    loadCarry(messId, year, month),
  ]);
  const closed = messMonth?.status === "CLOSED";

  const [members, deposits, closedSummaries] = await Promise.all([
    prisma.membership.findMany({
      where: {
        messId,
        OR: [
          { status: "ACTIVE" },
          ...(messMonth ? [{ deposits: { some: { monthId: messMonth.id } } }] : []),
          // আগের মাসের বাকি/অগ্রিম থাকা সদস্য (সরানো হলেও) দেখানো হয়
          ...[...carryInfo.map.entries()].filter(([, b]) => Math.abs(b) >= 0.01).map(([id]) => ({ id })),
        ],
      },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    }),
    messMonth
      ? prisma.deposit.findMany({
          where: { messId, monthId: messMonth.id, status: { in: [...COUNTED_STATUSES] } },
          orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        })
      : Promise.resolve([]),
    closed && messMonth ? prisma.memberMonthSummary.findMany({ where: { monthId: messMonth.id } }) : Promise.resolve([]),
  ]);

  const nameOf = new Map(members.map((m) => [m.id, m.user.name]));
  const depositByMember = new Map<string, number>();
  let totalDeposit = 0;
  for (const d of deposits) {
    const a = Number(d.amount);
    totalDeposit += a;
    depositByMember.set(d.membershipId, (depositByMember.get(d.membershipId) ?? 0) + a);
  }
  const carryByMember = carryInfo.map;
  const finalByMember = new Map(closedSummaries.map((s) => [s.membershipId, Number(s.balance)]));
  const totalCarry = members.reduce((s, m) => s + (carryByMember.get(m.id) ?? 0), 0);
  const myDeposit = depositByMember.get(membership.id) ?? 0;

  const editable = canEdit(membership.role) && !closed && (messMonth !== null || isCurrent);
  const admin = isAdmin(membership.role);
  const activeMembers = members.filter((m) => m.status === "ACTIVE").map((m) => ({ id: m.id, name: m.user.name }));

  const minDate = toDateStr(year, month, 1);
  const maxDate = toDateStr(year, month, isCurrent ? today.day : daysInMonth(year, month));
  const defaultDate = maxDate;

  // Issue থেকে আসা আগে-ভরা তথ্য (শুধু সম্পাদনার অনুমতি থাকলে)
  let prefill: { membershipId?: string; amount?: number; date?: string } | undefined;
  if (editable && sp.addFor && activeMembers.some((m) => m.id === sp.addFor)) {
    const amt = Number(sp.amount);
    const okDate = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) && sp.date >= minDate && sp.date <= maxDate;
    prefill = {
      membershipId: sp.addFor,
      amount: Number.isFinite(amt) && amt > 0 ? amt : undefined,
      date: okDate ? sp.date : undefined,
    };
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Balance Sheet</h1>
          <p className="mt-1 text-slate-600">{membership.mess.name} · জমার হিসাব</p>
          {membership.role === "COMMENTOR" && (
            <div className="mt-3">
              <ReportIssueButton
                label="⚠ জমার সমস্যা জানান"
                members={activeMembers}
                selfId={membership.id}
                defaultType="DEPOSIT"
                lockType
                defaultMembershipId={membership.id}
                maxDate={toDateStr(today.year, today.month, today.day)}
              />
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/balance?month=${monthKey(prevYm.year, prevYm.month)}`} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-50">←</Link>
          <span className="min-w-36 text-center font-semibold">{monthLabel(year, month)}</span>
          {canGoNext ? (
            <Link href={`/balance?month=${monthKey(nextYm.year, nextYm.month)}`} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-50">→</Link>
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
          <p className="text-xs text-slate-500">এই মাসে মোট জমা</p>
          <p className="mt-1 text-2xl font-bold">{money(totalDeposit)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">আপনার জমা</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{money(myDeposit)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">এন্ট্রির সংখ্যা</p>
          <p className="mt-1 text-2xl font-bold">{deposits.length}</p>
        </div>
      </div>

      {!messMonth && !isCurrent && (
        <p className="rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-600">এই মাসে কোনো ডেটা নেই।</p>
      )}
      {closed && (
        <p className="rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-600">
          এই মাসের হিসাব বন্ধ করা হয়েছে, তাই কোনো এন্ট্রি বদলানো যাবে না।
        </p>
      )}

      {/* সদস্য অনুযায়ী সারাংশ */}
      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="bg-slate-50 text-xs text-slate-500">
              <th className="px-4 py-2 text-left font-medium">Member</th>
              <th className="px-4 py-2 text-right font-medium">আগের মাসের ব্যালেন্স</th>
              <th className="px-4 py-2 text-right font-medium">এই মাসের জমা</th>
              <th className="px-4 py-2 text-right font-medium">মোট (ব্যালেন্স + জমা)</th>
              {closed && <th className="px-4 py-2 text-right font-medium">চূড়ান্ত ব্যালেন্স</th>}
            </tr>
          </thead>
          <tbody>
            {members.map((m) => {
              const carry = carryByMember.get(m.id) ?? 0;
              const dep = depositByMember.get(m.id) ?? 0;
              const fin = finalByMember.get(m.id);
              return (
                <tr key={m.id} className="border-t border-slate-100">
                  <td className="px-4 py-2 font-medium">
                    {m.user.name}
                    {m.status !== "ACTIVE" && <span className="ml-1 text-xs font-normal text-slate-400">(সরানো)</span>}
                  </td>
                  <td className={`px-4 py-2 text-right ${carry < 0 ? "text-red-600" : carry > 0 ? "text-emerald-700" : "text-slate-400"}`}>
                    {signedMoney(carry)}
                  </td>
                  <td className="px-4 py-2 text-right">{money(dep)}</td>
                  <td className="px-4 py-2 text-right font-semibold">{money(carry + dep)}</td>
                  {closed && (
                    <td className={`px-4 py-2 text-right font-semibold ${fin !== undefined && fin < 0 ? "text-red-600" : "text-emerald-700"}`}>
                      {fin === undefined ? "—" : signedMoney(fin)}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold">
              <td className="px-4 py-2">মোট</td>
              <td className="px-4 py-2 text-right">{signedMoney(totalCarry)}</td>
              <td className="px-4 py-2 text-right">{money(totalDeposit)}</td>
              <td className="px-4 py-2 text-right">{money(totalCarry + totalDeposit)}</td>
              {closed && <td className="px-4 py-2" />}
            </tr>
          </tfoot>
        </table>
      </section>
      <p className="text-xs text-slate-500">
        ব্যালেন্সের + চিহ্ন মানে আগের মাসে বেশি জমা ছিল (পাবে), − চিহ্ন মানে বাকি ছিল।
        {closed ? "" : " মাস বন্ধ করলে খরচ বাদ দিয়ে চূড়ান্ত ব্যালেন্স এখানে দেখা যাবে।"}
      </p>

      {/* জমার তালিকা */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">জমার তালিকা</h2>
          {editable && (
            <AddDepositButton members={activeMembers} defaultDate={defaultDate} minDate={minDate} maxDate={maxDate} prefill={prefill} />
          )}
        </div>

        {deposits.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">এই মাসে এখনও কোনো জমা নেই।</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-xs text-slate-500">
                  <th className="py-2 pr-4 text-left font-medium">তারিখ</th>
                  <th className="py-2 pr-4 text-left font-medium">Member</th>
                  <th className="py-2 pr-4 text-right font-medium">পরিমাণ</th>
                  <th className="py-2 pr-4 text-left font-medium">নোট</th>
                  {editable && <th className="py-2 text-right font-medium" />}
                </tr>
              </thead>
              <tbody>
                {deposits.map((d) => {
                  const pending = d.status === "PENDING_DELETE";
                  const name = nameOf.get(d.membershipId) ?? "—";
                  const dateStr = toDateStr(d.date.getUTCFullYear(), d.date.getUTCMonth() + 1, d.date.getUTCDate());
                  return (
                    <tr
                      key={d.id}
                      className={`border-t border-slate-100 ${pending ? "bg-yellow-100 ring-1 ring-inset ring-yellow-400" : ""}`}
                    >
                      <td className="py-2 pr-4 whitespace-nowrap">{shortDate.format(d.date)}</td>
                      <td className="py-2 pr-4 font-medium">{name}</td>
                      <td className="py-2 pr-4 text-right font-semibold">{money(Number(d.amount))}</td>
                      <td className="py-2 pr-4 text-slate-600">
                        {d.note ?? ""}
                        {pending && (
                          <span className="ml-2 rounded-full bg-yellow-200 px-2 py-0.5 text-xs font-medium text-yellow-900">
                            ডিলিট অনুরোধ অপেক্ষমাণ
                          </span>
                        )}
                      </td>
                      {editable && (
                        <td className="py-2 text-right">
                          {!pending && (
                            <DepositRowActions
                              deposit={{ id: d.id, membershipId: d.membershipId, date: dateStr, amount: Number(d.amount), note: d.note }}
                              memberName={name}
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
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
