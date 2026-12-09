import type { MessRole } from "@prisma/client";

export const ROLES: MessRole[] = ["ADMIN", "EDITOR", "COMMENTOR", "VIEWER"];

export const ROLE_HINT: Record<MessRole, string> = {
  ADMIN: "সব কিছু, সদস্য ও approval পরিচালনা",
  EDITOR: "এন্ট্রি যোগ ও এডিট (delete-এর জন্য Admin-এর অনুমোদন)",
  COMMENTOR: "দেখা ও মন্তব্য করা",
  VIEWER: "শুধু দেখা",
};

export const isAdmin = (role: MessRole) => role === "ADMIN";
export const canEdit = (role: MessRole) => role === "ADMIN" || role === "EDITOR";
export const canComment = (role: MessRole) => role !== "VIEWER";
