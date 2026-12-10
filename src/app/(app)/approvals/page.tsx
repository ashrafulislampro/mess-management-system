import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireActiveMembership } from "@/lib/tenant";
import { isAdmin } from "@/lib/permissions";
import { dateLabel } from "@/lib/dates";
import { fmt, guestTotal, mealTotal, toMealValues } from "@/lib/meals";
import ApprovalActions from "@/components/meals/ApprovalActions";

export const metadata = { title: "Approvals" };

export default async function ApprovalsPage() {
  const { membership } = await requireActiveMembership();
  if (!isAdmin(membership.role)) redirect("/dashboard");
  const messId = membership.messId;

  const [pending, recent] = await Promise.all([
    prisma.approvalRequest.findMany({
      where: { messId, status: "PENDING" },
      orderBy: { createdAt: "asc" },
    }),
    prisma.approvalRequest.findMany({
      where: { messId, status: { not: "PENDING" } },
      orderBy: { reviewedAt: "desc" },
      take: 10,
    }),
  ]);

  const all = [...pending, ...recent];
  const mealIds = all.filter((r) => r.entityType === "Meal").map((r) => r.entityId);
  const userIds = [...new Set(all.flatMap((r) => [r.requestedById, r.reviewedById].filter(Boolean) as string[]))];

  const [meals, users] = await Promise.all([
    prisma.meal.findMany({
      where: { id: { in: mealIds } },
      include: { membership: { include: { user: { select: { name: true } } } } },
    }),
    prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true } }),
  ]);
  const mealMap = new Map(meals.map((m) => [m.id, m]));
  const userMap = new Map(users.map((u) => [u.id, u.name]));

  function describe(entityId: string) {
    const m = mealMap.get(entityId);
    if (!m) return { title: "Meal (এন্ট্রি পাওয়া যায়নি)", detail: "" };
    const v = toMealValues(m);
    const d = m.date;
    return {
      title: `${m.membership.user.name} — ${dateLabel(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())}`,
      detail: `B ${fmt(v.breakfast)} · L ${fmt(v.lunch)} · D ${fmt(v.dinner)} · Guest ${fmt(guestTotal(v))} (মোট ${fmt(mealTotal(v))})`,
    };
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Approvals</h1>
        <p className="mt-1 text-slate-600">Editor-দের পাঠানো ডিলিটের অনুরোধ এখানে অনুমোদন বা বাতিল করুন।</p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">অপেক্ষমাণ ({pending.length})</h2>
        {pending.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">কোনো অনুরোধ নেই।</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {pending.map((r) => {
              const d = describe(r.entityId);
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
                  <ApprovalActions requestId={r.id} />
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
              const d = describe(r.entityId);
              return (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>{d.title}</span>
                  <span className={r.status === "APPROVED" ? "text-red-600" : "text-slate-500"}>
                    {r.status === "APPROVED" ? "ডিলিট অনুমোদিত" : "বাতিল"} · {userMap.get(r.reviewedById ?? "") ?? "—"}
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
