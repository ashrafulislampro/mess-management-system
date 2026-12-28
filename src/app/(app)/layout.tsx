import { Suspense } from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { siteConfig } from "@/lib/site-config";
import { canComment, canEdit, isAdmin } from "@/lib/permissions";
import { getActiveMembership, requireSession } from "@/lib/tenant";
import { getSubscriptionState } from "@/lib/subscription";
import AppShell, { type NavItem } from "@/components/layout/AppShell";
import AppShellSkeleton from "@/components/layout/AppShellSkeleton";

// সেশন, role ও সংখ্যা request-সময়ে আসে (Cache Components)। তাই স্থির অংশ (skeleton) আগে দেখিয়ে,
// ভেতরের অংশ Suspense-এ stream করা হয়। পেজগুলোও এই সীমানার ভেতরেই আছে।
async function AppLayoutInner({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  const active = await getActiveMembership(session.user.id);
  const isSuper = session.user.globalRole === "SUPER_ADMIN";

  const [pendingApprovals, openIssues, sub] = await Promise.all([
    active && isAdmin(active.role)
      ? prisma.approvalRequest.count({ where: { messId: active.messId, status: "PENDING" } })
      : Promise.resolve(0),
    active && canEdit(active.role)
      ? prisma.issue.count({ where: { messId: active.messId, status: "OPEN" } })
      : Promise.resolve(0),
    active ? getSubscriptionState(active.messId) : Promise.resolve(null),
  ]);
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
    items.push({ href: "/report", label: "Report", icon: "report" });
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

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<AppShellSkeleton />}>
      <AppLayoutInner>{children}</AppLayoutInner>
    </Suspense>
  );
}
