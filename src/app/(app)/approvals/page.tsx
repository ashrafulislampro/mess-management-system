import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireActiveMembership } from "@/lib/tenant";
import { isAdmin } from "@/lib/permissions";
import { dateLabel } from "@/lib/dates";
import { fmt, guestTotal, mealTotal, toMealValues } from "@/lib/meals";
import { money } from "@/lib/money";
import ApprovalActions from "@/components/meals/ApprovalActions";

export const metadata = { title: "Approvals" };
export const revalidate = 60;

export default async function ApprovalsPage() {
  const { membership } = await requireActiveMembership();
  if (!isAdmin(membership.role)) redirect("/dashboard");
  const messId = membership.messId;

  const [pending, recent] = await Promise.all([
    prisma.approvalRequest.findMany({ where: { messId, status: "PENDING" }, orderBy: { createdAt: "asc" } }),
    prisma.approvalRequest.findMany({
      where: { messId, status: { not: "PENDING" } },
      orderBy: { reviewedAt: "desc" },
      take: 10,
    }),
  ]);

  const all = [...pending, ...recent];
  const idsOf = (type: string) => all.filter((r) => r.entityType === type).map((r) => r.entityId);
  const userIds = [...new Set(all.flatMap((r) => [r.requestedById, r.reviewedById].filter(Boolean) as string[]))];

  const [meals, deposits, markets, utilities, memberRecs, users] = await Promise.all([
    prisma.meal.findMany({
      where: { id: { in: idsOf("Meal") } },
      include: { membership: { include: { user: { select: { name: true } } } } },
    }),
    prisma.deposit.findMany({
      where: { id: { in: idsOf("Deposit") } },
      include: { membership: { include: { user: { select: { name: true } } } } },
    }),
    prisma.marketEntry.findMany({
      where: { id: { in: idsOf("MarketEntry") } },
      include: { shopper: { include: { user: { select: { name: true } } } } },
    }),
    prisma.utilityBill.findMany({ where: { id: { in: idsOf("UtilityBill") } } }),
    prisma.membership.findMany({
      where: { id: { in: idsOf("Membership") } },
      include: { user: { select: { name: true, email: true } } },
    }),
    prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true } }),
  ]);
  const mealMap = new Map(meals.map((m) => [m.id, m]));
  const depositMap = new Map(deposits.map((d) => [d.id, d]));
  const memberMap = new Map(memberRecs.map((m) => [m.id, m]));
  const marketMap = new Map(markets.map((m) => [m.id, m]));
  const utilityMap = new Map(utilities.map((u) => [u.id, u]));
  const userMap = new Map(users.map((u) => [u.id, u.name]));

  function describe(entityType: string, entityId: string) {
    if (entityType === "MarketEntry") {
      const m = marketMap.get(entityId);
      if (!m) return { title: "বাজার (এন্ট্রি পাওয়া যায়নি)", detail: "" };
      const dt = m.date;
      return {
        title: `বাজার — ${dateLabel(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())}`,
        detail: `${money(Number(m.amount))}${m.shopper ? ` · বাজারকারী ${m.shopper.user.name}` : ""}${m.description ? ` · ${m.description}` : ""}`,
      };
    }
    if (entityType === "UtilityBill") {
      const u = utilityMap.get(entityId);
      if (!u) return { title: "ইউটিলিটি (বিল পাওয়া যায়নি)", detail: "" };
      return { title: `ইউটিলিটি বিল — ${u.title}`, detail: `${money(Number(u.amount))}${u.note ? ` · ${u.note}` : ""}` };
    }
    if (entityType === "Membership") {
      const m = memberMap.get(entityId);
      if (!m) return { title: "সদস্য (পাওয়া যায়নি)", detail: "" };
      return {
        title: `${m.user.name} — mess থেকে সরানো`,
        detail: `${m.user.email} · বর্তমান role ${m.role}`,
      };
    }
    if (entityType === "Deposit") {
      const d = depositMap.get(entityId);
      if (!d) return { title: "Deposit (এন্ট্রি পাওয়া যায়নি)", detail: "" };
      const dt = d.date;
      return {
        title: `${d.membership.user.name} — ${dateLabel(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())}`,
        detail: `জমা ${money(Number(d.amount))}${d.note ? ` · ${d.note}` : ""}`,
      };
    }
    const m = mealMap.get(entityId);
    if (!m) return { title: "Meal (এন্ট্রি পাওয়া যায়নি)", detail: "" };
    const v = toMealValues(m);
    const dt = m.date;
    return {
      title: `${m.membership.user.name} — ${dateLabel(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())}`,
      detail: `B ${fmt(v.breakfast)} · L ${fmt(v.lunch)} · D ${fmt(v.dinner)} · Guest ${fmt(guestTotal(v))} (মোট ${fmt(mealTotal(v))})`,
    };
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Approvals</h1>
        <p className="mt-1 text-slate-600">Editor-দের পাঠানো ডিলিট ও সদস্য সরানোর অনুরোধ এখানে অনুমোদন বা বাতিল করুন।</p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">অপেক্ষমাণ ({pending.length})</h2>
        {pending.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">কোনো অনুরোধ নেই।</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {pending.map((r) => {
              const d = describe(r.entityType, r.entityId);
              return (
                <li key={r.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-medium">
                      <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">{r.entityType} · {r.action}</span>
                      {d.title}
                    </p>
                    <p className="text-sm text-slate-600">{d.detail}</p>
                    <p className="text-xs text-slate-500">
                      অনুরোধকারী: {userMap.get(r.requestedById) ?? "—"}
                      {r.reason ? ` · কারণ: ${r.reason}` : ""}
                    </p>
                  </div>
                  <ApprovalActions requestId={r.id} approveLabel={r.entityType === "Membership" ? "Approve removal" : "Approve delete"} />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {recent.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold">সাম্প্রতিক সিদ্ধান্ত</h2>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {recent.map((r) => {
              const d = describe(r.entityType, r.entityId);
              return (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>
                    <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">{r.entityType}</span>
                    {d.title}
                  </span>
                  <span className={r.status === "APPROVED" ? "text-red-600" : "text-slate-500"}>
                    {r.status === "APPROVED" ? (r.entityType === "Membership" ? "সরানো অনুমোদিত" : "ডিলিট অনুমোদিত") : "বাতিল"} · {userMap.get(r.reviewedById ?? "") ?? "—"}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
