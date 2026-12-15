import { prisma } from "@/lib/prisma";
import { requireActiveMembership } from "@/lib/tenant";
import { isAdmin, ROLE_HINT } from "@/lib/permissions";
import { dhakaToday, toDateStr } from "@/lib/dates";
import InviteCodeCard from "@/components/mess/InviteCodeCard";
import MemberActions from "@/components/mess/MemberActions";
import RequestRemovalButton from "@/components/mess/RequestRemovalButton";
import ReportIssueButton from "@/components/issues/ReportIssueButton";

export const metadata = { title: "Members" };
export const revalidate = 60;

export default async function MembersPage() {
  const { session, membership } = await requireActiveMembership();
  const role = membership.role;
  const admin = isAdmin(role);
  const editor = role === "EDITOR";
  const commentor = role === "COMMENTOR";

  const [members, pendingRemovals] = await Promise.all([
    prisma.membership.findMany({
      where: {
        messId: membership.messId,
        status: admin ? { in: ["ACTIVE", "PENDING"] } : "ACTIVE",
      },
      include: { user: { select: { name: true, email: true, phone: true } } },
      orderBy: [{ status: "asc" }, { createdAt: "asc" }],
    }),
    admin || editor
      ? prisma.approvalRequest.findMany({
          where: { messId: membership.messId, entityType: "Membership", status: "PENDING" },
          select: { entityId: true },
        })
      : Promise.resolve([]),
  ]);

  const removalPending = new Set(pendingRemovals.map((r) => r.entityId));
  const pending = members.filter((m) => m.status === "PENDING");
  const active = members.filter((m) => m.status === "ACTIVE");
  const memberOptions = active.map((m) => ({ id: m.id, name: m.user.name }));
  const t = dhakaToday();
  const todayStr = toDateStr(t.year, t.month, t.day);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Members</h1>
        <p className="mt-1 text-slate-600">{membership.mess.name} · মোট সক্রিয় সদস্য {active.length} জন</p>
      </div>

      {admin && <InviteCodeCard messId={membership.messId} code={membership.mess.inviteCode} />}

      {admin && pending.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <h2 className="font-semibold text-amber-900">অনুমোদনের অপেক্ষায় ({pending.length})</h2>
          <ul className="mt-3 divide-y divide-amber-200/60">
            {pending.map((m) => (
              <li key={m.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium">{m.user.name}</p>
                  <p className="text-sm text-slate-600">{m.user.email}{m.user.phone ? ` · ${m.user.phone}` : ""}</p>
                </div>
                <MemberActions membershipId={m.id} status="PENDING" role={m.role} name={m.user.name} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">সক্রিয় সদস্য</h2>
        <ul className="mt-3 divide-y divide-slate-100">
          {active.map((m) => {
            const isMe = m.userId === session.user.id;
            const isRemovalPending = removalPending.has(m.id);
            return (
              <li key={m.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium">
                    {m.user.name}
                    {isMe && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-500">আপনি</span>}
                    {isRemovalPending && (
                      <span className="ml-2 rounded-full bg-yellow-100 px-2 py-0.5 text-xs font-medium text-yellow-900">
                        সরানোর অনুরোধ অপেক্ষমাণ
                      </span>
                    )}
                  </p>
                  {admin ? (
                    <p className="text-sm text-slate-600">{m.user.email}{m.user.phone ? ` · ${m.user.phone}` : ""}</p>
                  ) : (
                    <p className="text-sm text-slate-500">{m.role}</p>
                  )}
                </div>

                {admin && <MemberActions membershipId={m.id} status="ACTIVE" role={m.role} name={m.user.name} />}

                {editor && !isMe && m.role !== "ADMIN" && !isRemovalPending && (
                  <RequestRemovalButton membershipId={m.id} name={m.user.name} />
                )}

                {commentor && !isMe && (
                  <ReportIssueButton
                    label="mess ছেড়েছেন? জানান"
                    variant="small"
                    members={memberOptions}
                    selfId={membership.id}
                    defaultType="MEMBER"
                    lockType
                    defaultMembershipId={m.id}
                    maxDate={todayStr}
                  />
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {admin && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
          <h2 className="font-semibold text-slate-900">Role পরিচিতি</h2>
          <ul className="mt-2 space-y-1">
            {Object.entries(ROLE_HINT).map(([r, h]) => (
              <li key={r}><span className="font-medium text-slate-800">{r}</span>: {h}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
