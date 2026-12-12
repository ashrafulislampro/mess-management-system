import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { siteConfig } from "@/lib/site-config";
import { canComment, canEdit, isAdmin } from "@/lib/permissions";
import SignOutButton from "@/components/auth/SignOutButton";
import { getActiveMembership, requireSession } from "@/lib/tenant";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  const active = await getActiveMembership(session.user.id);

  let pendingApprovals = 0;
  if (active && isAdmin(active.role)) {
    pendingApprovals = await prisma.approvalRequest.count({
      where: { messId: active.messId, status: "PENDING" },
    });
  }

  // সমস্যা (Issues) দেখতে পায় Admin, Editor ও Commentor; চলমান সংখ্যা দেখায় Admin ও Editor-কে
  let openIssues = 0;
  if (active && canEdit(active.role)) {
    openIssues = await prisma.issue.count({ where: { messId: active.messId, status: "OPEN" } });
  }

  const links: { href: string; label: string }[] = [{ href: "/dashboard", label: "Dashboard" }];
  if (active) {
    links.push({ href: "/meals", label: "Meals" });
    links.push({ href: "/balance", label: "Balance" });
    links.push({ href: "/market", label: "Market" });
    links.push({ href: "/utilities", label: "Utilities" });
    if (canComment(active.role)) {
      links.push({ href: "/issues", label: openIssues > 0 ? `Issues (${openIssues})` : "Issues" });
    }
    if (isAdmin(active.role)) {
      links.push({ href: "/approvals", label: pendingApprovals > 0 ? `Approvals (${pendingApprovals})` : "Approvals" });
      links.push({ href: "/month-close", label: "Month close" });
    }
    links.push({ href: "/members", label: "Members" });
  }
  links.push({ href: "/join-mess", label: "Join / Create" });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <Link href="/dashboard" className="flex items-center gap-2 font-bold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">M</span>
            {siteConfig.name}
          </Link>
          <nav className="order-3 flex w-full gap-4 overflow-x-auto text-sm font-medium text-slate-600 sm:order-none sm:w-auto">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="whitespace-nowrap hover:text-emerald-700">
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-slate-600 sm:block">{session.user.name}</span>
            <SignOutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
