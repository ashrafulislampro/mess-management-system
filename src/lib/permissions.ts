import type { MessRole } from "@prisma/client";

export const ROLES: MessRole[] = ["ADMIN", "EDITOR", "COMMENTOR", "VIEWER"];

export const ROLE_HINT: Record<MessRole, string> = {
  ADMIN: "সব কিছু: সদস্য, approval ও সমস্যার সমাধান",
  EDITOR: "এন্ট্রি যোগ ও এডিট, সমস্যার সমাধান। ডিলিট ও সদস্য সরানোর জন্য Admin-এর অনুমোদন লাগে",
  COMMENTOR: "দেখা এবং সমস্যা জানানো ও মন্তব্য করা (মিল বা জমার ভুল, সদস্য সরানোর অনুরোধ)",
  VIEWER: "শুধু দেখা",
};

export const isAdmin = (role: MessRole) => role === "ADMIN";
export const canEdit = (role: MessRole) => role === "ADMIN" || role === "EDITOR";
// Issues দেখা, সমস্যা জানানো ও মন্তব্য করা
export const canComment = (role: MessRole) => role !== "VIEWER";
// সমস্যার সমাধান করা (resolve/dismiss)
export const canResolveIssues = canEdit;
