import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireActiveMembership } from "@/lib/tenant";
import { canComment, canResolveIssues, isAdmin } from "@/lib/permissions";
import { dateLabel, monthKey, toDateStr } from "@/lib/dates";
import { COUNTED_STATUSES, fmt, guestTotal, mealTotal, toMealValues } from "@/lib/meals";
import { money } from "@/lib/money";
import { ISSUE_STATUS_LABEL, ISSUE_TYPE_BADGE, ISSUE_TYPE_LABEL } from "@/lib/issues";
import CommentForm from "@/components/issues/CommentForm";
import IssueActions from "@/components/issues/IssueActions";

export const metadata = { title: "Issue" };

const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" });

export default async function IssueDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { session, membership } = await requireActiveMembership();
  if (!canComment(membership.role)) redirect("/dashboard");

  const issue = await prisma.issue.findUnique({
    where: { id },
    include: { comments: { orderBy: { createdAt: "asc" } } },
  });
  if (!issue || issue.messId !== membership.messId) notFound();

  const messId = membership.messId;
  const userIds = [...new Set([issue.createdById, issue.resolvedById, ...issue.comments.map((c) => c.userId)].filter(Boolean) as string[])];
  const [users, roles, target] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true } }),
    prisma.membership.findMany({ where: { messId, userId: { in: userIds } }, select: { userId: true, role: true } }),
    issue.targetMembershipId
      ? prisma.membership.findUnique({
          where: { id: issue.targetMembershipId },
          include: { user: { select: { name: true } } },
        })
      : Promise.resolve(null),
  ]);
  const userName = new Map(users.map((u) => [u.id, u.name]));
  const roleOf = new Map(roles.map((r) => [r.userId, r.role]));
  const targetName = target?.user.name ?? null;

  const issueDate = issue.date;
  const dateStr = issueDate
    ? toDateStr(issueDate.getUTCFullYear(), issueDate.getUTCMonth() + 1, issueDate.getUTCDate())
    : null;

  // রেকর্ডে এখন কী আছে, সমাধানকারীর সুবিধার জন্য
  let recordedMeal: ReturnType<typeof toMealValues> | null = null;
  let recordedDeposits: { total: number; count: number; label: string } | null = null;

  if (issue.type === "MEAL" && target && issueDate) {
    const meal = await prisma.meal.findFirst({
      where: { messId, membershipId: target.id, date: issueDate, status: { in: [...COUNTED_STATUSES] } },
    });
    recordedMeal = meal ? toMealValues(meal) : null;
  }

  const refYm = issueDate
    ? { year: issueDate.getUTCFullYear(), month: issueDate.getUTCMonth() + 1 }
    : { year: issue.createdAt.getUTCFullYear(), month: issue.createdAt.getUTCMonth() + 1 };

  if (issue.type === "DEPOSIT" && target) {
    const start = new Date(Date.UTC(refYm.year, refYm.month - 1, 1));
    const end = new Date(Date.UTC(refYm.year, refYm.month, 1));
    const deps = await prisma.deposit.findMany({
      where: { messId, membershipId: target.id, date: { gte: start, lt: end }, status: { in: [...COUNTED_STATUSES] } },
    });
    recordedDeposits = {
      total: deps.reduce((s, d) => s + Number(d.amount), 0),
      count: deps.length,
      label: monthKey(refYm.year, refYm.month),
    };
  }

  const editor = canResolveIssues(membership.role);
  const open = issue.status === "OPEN";
  const st = ISSUE_STATUS_LABEL[issue.status];

  const roleBadge = (uid: string) => {
    const r = roleOf.get(uid);
    return r ? <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-normal text-slate-500">{r}</span> : null;
  };

  const claimedMeals = issue.claimedMeals !== null ? Number(issue.claimedMeals) : null;
  const claimedAmount = issue.claimedAmount !== null ? Number(issue.claimedAmount) : null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/issues" className="text-sm text-emerald-700 hover:underline">← সব Issues</Link>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ISSUE_TYPE_BADGE[issue.type]}`}>{ISSUE_TYPE_LABEL[issue.type]}</span>
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${st.cls}`}>{st.text}</span>
        </div>
        <h1 className="mt-2 text-xl font-bold">{issue.title}</h1>
        <p className="mt-1 text-xs text-slate-500">
          জানিয়েছেন {userName.get(issue.createdById) ?? "—"} · {when.format(issue.createdAt)}
        </p>

        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          {targetName && (
            <div>
              <dt className="text-xs text-slate-500">সদস্য</dt>
              <dd className="font-medium">{targetName}</dd>
            </div>
          )}
          {issueDate && (
            <div>
              <dt className="text-xs text-slate-500">তারিখ</dt>
              <dd className="font-medium">{dateLabel(issueDate.getUTCFullYear(), issueDate.getUTCMonth() + 1, issueDate.getUTCDate())}</dd>
            </div>
          )}
          {claimedMeals !== null && (
            <div>
              <dt className="text-xs text-slate-500">সদস্যের দাবি অনুযায়ী সঠিক মোট মিল</dt>
              <dd className="font-medium">{fmt(claimedMeals)}</dd>
            </div>
          )}
          {claimedAmount !== null && (
            <div>
              <dt className="text-xs text-slate-500">দাবিকৃত জমা</dt>
              <dd className="font-medium">{money(claimedAmount)}</dd>
            </div>
          )}
        </dl>

        {issue.description && (
          <p className="mt-4 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{issue.description}</p>
        )}

        {issue.type === "MEAL" && (
          <div className="mt-4 rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm">
            <p className="font-medium text-sky-900">রেকর্ডে এখন যা আছে</p>
            {recordedMeal ? (
              <p className="mt-1 text-sky-900">
                B {fmt(recordedMeal.breakfast)} · L {fmt(recordedMeal.lunch)} · D {fmt(recordedMeal.dinner)} · Guest {fmt(guestTotal(recordedMeal))} (মোট {fmt(mealTotal(recordedMeal))})
              </p>
            ) : (
              <p className="mt-1 text-sky-900">ওই দিনে এই সদস্যের কোনো মিল এন্ট্রি নেই।</p>
            )}
          </div>
        )}

        {issue.type === "DEPOSIT" && recordedDeposits && (
          <div className="mt-4 rounded-lg border border-violet-200 bg-violet-50 p-3 text-sm text-violet-900">
            <p className="font-medium">রেকর্ডে এখন যা আছে ({recordedDeposits.label})</p>
            <p className="mt-1">
              এই সদস্যের মোট জমা {money(recordedDeposits.total)} ({recordedDeposits.count}টি এন্ট্রি)
            </p>
          </div>
        )}

        {!open && (
          <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm">
            <p className="font-medium">
              {issue.status === "RESOLVED" ? "সমাধান করেছেন" : "বাতিল করেছেন"}: {userName.get(issue.resolvedById ?? "") ?? "—"}
              {issue.resolvedAt ? ` · ${when.format(issue.resolvedAt)}` : ""}
            </p>
            {issue.resolutionNote && <p className="mt-1 text-slate-700">{issue.resolutionNote}</p>}
          </div>
        )}
      </section>

      {open && editor && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold">সমাধান</h2>

          {issue.type === "MEAL" && dateStr && (
            <p className="mt-2 text-sm text-slate-600">
              <Link href={`/meals?date=${dateStr}`} className="font-medium text-emerald-700 hover:underline">
                এই দিনের মিল এন্ট্রি ঠিক করুন →
              </Link>
            </p>
          )}
          {issue.type === "DEPOSIT" && target && (
            <p className="mt-2 text-sm text-slate-600">
              <Link
                href={`/balance?month=${monthKey(refYm.year, refYm.month)}&addFor=${target.id}${claimedAmount !== null ? `&amount=${claimedAmount}` : ""}${dateStr ? `&date=${dateStr}` : ""}`}
                className="font-medium text-emerald-700 hover:underline"
              >
                জমা যোগ করুন (তথ্য আগে থেকে ভরা থাকবে) →
              </Link>
            </p>
          )}
          {issue.type === "MEMBER" && (
            <p className="mt-2 text-sm text-slate-600">
              {isAdmin(membership.role)
                ? "আপনি সরাসরি সদস্যকে সরাতে পারেন, কোনো অনুমোদন লাগবে না।"
                : "আপনি Editor, তাই সরানোর জন্য Admin-এর অনুমোদনের অনুরোধ পাঠাতে হবে।"}
            </p>
          )}

          <div className="mt-4">
            <IssueActions issueId={issue.id} type={issue.type} isAdmin={isAdmin(membership.role)} targetName={targetName} />
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">আলোচনা ({issue.comments.length})</h2>
        {issue.comments.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">এখনও কোনো মন্তব্য নেই।</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {issue.comments.map((c) => (
              <li key={c.id} className={`rounded-xl p-3 ${c.userId === session.user.id ? "bg-emerald-50" : "bg-slate-50"}`}>
                <p className="text-sm font-medium">
                  {userName.get(c.userId) ?? "—"}
                  {roleBadge(c.userId)}
                  <span className="ml-2 text-xs font-normal text-slate-500">{when.format(c.createdAt)}</span>
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{c.body}</p>
              </li>
            ))}
          </ul>
        )}
        {open ? <CommentForm issueId={issue.id} /> : <p className="mt-4 text-sm text-slate-500">এই সমস্যা বন্ধ, তাই নতুন মন্তব্য করা যাবে না।</p>}
      </section>
    </div>
  );
}
