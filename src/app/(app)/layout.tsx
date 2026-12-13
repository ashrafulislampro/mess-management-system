import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { siteConfig } from "@/lib/site-config";
import { canComment, canEdit, isAdmin } from "@/lib/permissions";
import { getActiveMembership, requireSession } from "@/lib/tenant";
import { getSubscriptionState } from "@/lib/subscription";
import AppShell, { type NavItem } from "@/components/layout/AppShell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  const active = await getActiveMembership(session.user.id);
  const isSuper = session.user.globalRole === "SUPER_ADMIN";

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

  const sub = active ? await getSubscriptionState(active.messId) : null;
  const subIssue =
    sub && sub.state !== "ACTIVE"
      ? {
          cls: "bg-red-600",
          text: sub.state === "EXPIRED" ? "Subscription-এর মেয়াদ শেষ।" : sub.state === "INACTIVE" ? "Subscription নিষ্ক্রিয়।" : "এই mess-এর কোনো subscription নেই।",
        }
      : sub && sub.daysLeft !== null && sub.daysLeft <= 7
      ? { cls: "bg-amber-500", text: `Subscription-এর মেয়াদ আর ${sub.daysLeft} দিন বাকি।` }
      : null;

  const items: NavItem[] = [{ href: "/dashboard", label: "Dashboard", icon: "home" }];
  if (active) {
    items.push(
      { href: "/meals", label: "Meal Sheet", icon: "meal" },
      { href: "/balance", label: "Balance Sheet", icon: "wallet" },
      { href: "/market", label: "Market Value Sheet", icon: "cart" },
      { href: "/utilities", label: "Utility Bill Sheet", icon: "bolt" }
    );
    if (canComment(active.role)) items.push({ href: "/issues", label: "Issues", icon: "alert", badge: openIssues });
    if (isAdmin(active.role)) {
      items.push(
        { href: "/approvals", label: "Approvals", icon: "check", badge: pendingApprovals },
        { href: "/month-close", label: "Month Close", icon: "lock" },
        { href: "/subscription", label: "Subscription", icon: "card" }
      );
    }
    items.push({ href: "/members", label: "Members", icon: "users" });
  }
  items.push({ href: "/join-mess", label: "Join / Create", icon: "plus" });
  if (isSuper) {
    items.push(
      { href: "/admin/messes", label: "Admin : Messes", icon: "shield" },
      { href: "/admin/coupons", label: "Admin : Coupons", icon: "ticket" }
    );
  }

  const banner = subIssue ? (
    <div className={`${subIssue.cls} px-4 py-2 text-center text-sm font-medium text-white`}>
      {subIssue.text} {sub && sub.state !== "ACTIVE" ? "এখন শুধু দেখা যাবে, এন্ট্রি বদলানো যাবে না। " : ""}
      <Link href="/subscription" className="underline">Subscription দেখুন →</Link>
    </div>
  ) : null;

  return (
    <AppShell
      items={items}
      brand={siteConfig.name}
      userName={session.user.name ?? "User"}
      messName={active?.mess.name ?? null}
      role={active ? active.role : isSuper ? "SUPER ADMIN" : null}
      banner={banner}
    >
      {children}
    </AppShell>
  );
}
