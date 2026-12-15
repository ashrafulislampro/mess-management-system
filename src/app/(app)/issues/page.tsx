import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireActiveMembership } from "@/lib/tenant";
import { canComment } from "@/lib/permissions";
import { dhakaToday, toDateStr } from "@/lib/dates";
import { ISSUE_STATUS_LABEL, ISSUE_TYPE_BADGE, ISSUE_TYPE_LABEL } from "@/lib/issues";
import ReportIssueButton from "@/components/issues/ReportIssueButton";

export const metadata = { title: "Issues" };
export const revalidate = 60;

const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" });

export default async function IssuesPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { membership } = await requireActiveMembership();
  if (!canComment(membership.role)) redirect("/dashboard");

  const sp = await searchParams;
  const showClosed = sp.status === "closed";
  const messId = membership.messId;

  const [issues, openCount, closedCount, members] = await Promise.all([
    prisma.issue.findMany({
      where: { messId, status: showClosed ? { in: ["RESOLVED", "DISMISSED"] } : "OPEN" },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { comments: true } } },
      take: 100,
    }),
    prisma.issue.count({ where: { messId, status: "OPEN" } }),
    prisma.issue.count({ where: { messId, status: { in: ["RESOLVED", "DISMISSED"] } } }),
    prisma.membership.findMany({
      where: { messId, status: "ACTIVE" },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const users = await prisma.user.findMany({
    where: { id: { in: [...new Set(issues.map((i) => i.createdById))] } },
    select: { id: true, name: true },
  });
  const userName = new Map(users.map((u) => [u.id, u.name]));

  const t = dhakaToday();
  const todayStr = toDateStr(t.year, t.month, t.day);
  const memberOptions = members.map((m) => ({ id: m.id, name: m.user.name }));

  const tab = (active: boolean) =>
    `rounded-full px-4 py-1.5 text-sm font-medium ${active ? "bg-emerald-600 text-white" : "bg-white text-slate-700 border border-slate-300 hover:bg-slate-50"}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Issues</h1>
          <p className="mt-1 text-slate-600">মিল, জমা বা সদস্য নিয়ে কোনো সমস্যা থাকলে এখানে জানান ও আলোচনা করুন।</p>
        </div>
        <ReportIssueButton
          label="+ নতুন সমস্যা"
          variant="primary"
          members={memberOptions}
          selfId={membership.id}
          defaultType="MEAL"
          defaultMembershipId={membership.id}
          maxDate={todayStr}
        />
      </div>

      <div className="flex gap-2">
        <Link href="/issues" className={tab(!showClosed)}>চলমান ({openCount})</Link>
        <Link href="/issues?status=closed" className={tab(showClosed)}>বন্ধ ({closedCount})</Link>
      </div>

      {issues.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          {showClosed ? "এখনও কোনো সমস্যা বন্ধ হয়নি।" : "কোনো চলমান সমস্যা নেই।"}
        </p>
      ) : (
        <ul className="space-y-3">
          {issues.map((i) => {
            const st = ISSUE_STATUS_LABEL[i.status];
            return (
              <li key={i.id}>
                <Link href={`/issues/${i.id}`} className="block rounded-2xl border border-slate-200 bg-white p-4 hover:border-emerald-300 hover:shadow-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ISSUE_TYPE_BADGE[i.type]}`}>{ISSUE_TYPE_LABEL[i.type]}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${st.cls}`}>{st.text}</span>
                  </div>
                  <p className="mt-2 font-medium">{i.title}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    জানিয়েছেন {userName.get(i.createdById) ?? "—"} · {when.format(i.createdAt)} · {i._count.comments}টি মন্তব্য
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
