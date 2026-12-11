import type { IssueStatus, IssueType } from "@prisma/client";

export const ISSUE_TYPE_LABEL: Record<IssueType, string> = {
  MEAL: "মিলের ভুল",
  DEPOSIT: "জমার সমস্যা",
  MEMBER: "সদস্য সরানোর অনুরোধ",
  OTHER: "অন্যান্য",
};

export const ISSUE_TYPE_HINT: Record<IssueType, string> = {
  MEAL: "কারও মিল বেশি বা কম ওঠানো হয়েছে",
  DEPOSIT: "জমা দেওয়া টাকা রেকর্ডে নেই বা ভুল পরিমাণ",
  MEMBER: "সদস্য mess ছেড়ে গেছে, তাকে বাদ দিতে হবে",
  OTHER: "অন্য কোনো সমস্যা বা মন্তব্য",
};

export const ISSUE_STATUS_LABEL: Record<IssueStatus, { text: string; cls: string }> = {
  OPEN: { text: "চলমান", cls: "bg-amber-100 text-amber-800" },
  RESOLVED: { text: "সমাধান হয়েছে", cls: "bg-emerald-100 text-emerald-800" },
  DISMISSED: { text: "বাতিল", cls: "bg-slate-200 text-slate-700" },
};

export const ISSUE_TYPE_BADGE: Record<IssueType, string> = {
  MEAL: "bg-sky-100 text-sky-800",
  DEPOSIT: "bg-violet-100 text-violet-800",
  MEMBER: "bg-rose-100 text-rose-800",
  OTHER: "bg-slate-100 text-slate-700",
};
