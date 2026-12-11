"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { loadActiveMembership, requireSession } from "@/lib/tenant";
import { canComment, canEdit, canResolveIssues, isAdmin } from "@/lib/permissions";
import { dateLabel, dhakaToday, parseDateStr, toDateStr, toUtcDate } from "@/lib/dates";
import { fmt } from "@/lib/meals";
import {
  createRemovalRequest,
  editorRemovalBlocker,
  hasPendingRemoval,
  performRemoval,
  removalBlocker,
} from "@/lib/member-removal";
import { commentSchema, createIssueSchema } from "@/validations/issue.schema";

type Result = { error?: string };

async function context(check: (role: Parameters<typeof canComment>[0]) => boolean, denied: string) {
  const session = await requireSession();
  const membership = await loadActiveMembership(session.user.id);
  if (!membership) return { error: "কোনো সক্রিয় mess নেই" as const };
  if (!check(membership.role)) return { error: denied };
  return { session, membership };
}

function revalidateIssues(id?: string) {
  revalidatePath("/issues");
  if (id) revalidatePath(`/issues/${id}`);
}

export async function createIssueAction(input: unknown): Promise<Result & { id?: string }> {
  const ctx = await context(canComment, "সমস্যা জানানোর অনুমতি আপনার নেই");
  if ("error" in ctx) return { error: ctx.error };
  const { session, membership } = ctx;

  const parsed = createIssueSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "ডেটা সঠিক নয়" };
  const d = parsed.data;
  const messId = membership.messId;
  const description = d.description || null;

  let targetName = "";
  let target = null as { id: string; messId: string; status: string; user: { name: string } } | null;
  if (d.type !== "OTHER") {
    if (!d.targetMembershipId) return { error: "সদস্য বাছুন" };
    target = await prisma.membership.findUnique({
      where: { id: d.targetMembershipId },
      select: { id: true, messId: true, status: true, user: { select: { name: true } } },
    });
    if (!target || target.messId !== messId || target.status !== "ACTIVE") {
      return { error: "এই সদস্য সক্রিয় নন" };
    }
    targetName = target.user.name;
  }

  const today = dhakaToday();
  const todayStr = toDateStr(today.year, today.month, today.day);
  let dateObj: Date | null = null;
  let dateText = "";
  if (d.date) {
    const p = parseDateStr(d.date);
    if (!p) return { error: "তারিখ সঠিক নয়" };
    if (d.date > todayStr) return { error: "ভবিষ্যতের তারিখ দেওয়া যাবে না" };
    dateObj = toUtcDate(p.year, p.month, p.day);
    dateText = dateLabel(p.year, p.month, p.day);
  }

  let title = "";
  if (d.type === "MEAL") {
    if (!dateObj) return { error: "মিলের তারিখ দিন" };
    title = `মিলের ভুল: ${targetName} — ${dateText}`;
    if (d.claimedMeals !== undefined) title += ` (সঠিক মিল ${fmt(d.claimedMeals)})`;
  } else if (d.type === "DEPOSIT") {
    if (d.claimedAmount === undefined) return { error: "জমার পরিমাণ লিখুন" };
    title = `জমার সমস্যা: ${targetName} — ৳${d.claimedAmount}`;
  } else if (d.type === "MEMBER") {
    if (target!.id === membership.id) return { error: "নিজেকে সরানোর অনুরোধ করা যাবে না" };
    const dup = await prisma.issue.count({
      where: { messId, type: "MEMBER", status: "OPEN", targetMembershipId: target!.id },
    });
    if (dup > 0) return { error: "এই সদস্যকে সরানোর অনুরোধ আগেই চলছে" };
    title = `সদস্য সরানোর অনুরোধ: ${targetName}`;
  } else {
    if (!description || description.length < 5) return { error: "সমস্যার বিবরণ লিখুন (কমপক্ষে ৫ অক্ষর)" };
    title = description.length > 60 ? `${description.slice(0, 60)}…` : description;
  }

  const issue = await prisma.$transaction(async (tx) => {
    const created = await tx.issue.create({
      data: {
        messId,
        type: d.type,
        title,
        description,
        targetMembershipId: target?.id ?? null,
        date: dateObj,
        claimedMeals: d.type === "MEAL" ? d.claimedMeals ?? null : null,
        claimedAmount: d.type === "DEPOSIT" ? d.claimedAmount ?? null : null,
        createdById: session.user.id,
      },
    });
    await writeAudit(tx, {
      messId,
      userId: session.user.id,
      action: "CREATE",
      entityType: "Issue",
      entityId: created.id,
      after: { type: d.type, title },
    });
    return created;
  });

  revalidateIssues();
  return { id: issue.id };
}

export async function addCommentAction(issueId: string, input: unknown): Promise<Result> {
  const ctx = await context(canComment, "মন্তব্য করার অনুমতি আপনার নেই");
  if ("error" in ctx) return { error: ctx.error };
  const { session, membership } = ctx;

  const parsed = commentSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "মন্তব্য সঠিক নয়" };

  const issue = await prisma.issue.findUnique({ where: { id: issueId } });
  if (!issue || issue.messId !== membership.messId) return { error: "সমস্যা পাওয়া যায়নি" };
  if (issue.status !== "OPEN") return { error: "এই সমস্যা বন্ধ হয়ে গেছে" };

  await prisma.issueComment.create({
    data: { issueId, userId: session.user.id, body: parsed.data.body },
  });
  revalidateIssues(issueId);
  return {};
}

// Admin বা Editor: সমাধান হয়েছে বা বাতিল
export async function resolveIssueAction(
  issueId: string,
  outcome: "RESOLVED" | "DISMISSED",
  note?: string
): Promise<Result> {
  const ctx = await context(canResolveIssues, "সমস্যার সমাধান করার অনুমতি শুধু Admin ও Editor-এর");
  if ("error" in ctx) return { error: ctx.error };
  const { session, membership } = ctx;

  const issue = await prisma.issue.findUnique({ where: { id: issueId } });
  if (!issue || issue.messId !== membership.messId) return { error: "সমস্যা পাওয়া যায়নি" };
  if (issue.status !== "OPEN") return { error: "এই সমস্যা আগেই বন্ধ হয়েছে" };

  await prisma.$transaction(async (tx) => {
    await tx.issue.update({
      where: { id: issueId },
      data: {
        status: outcome,
        resolvedById: session.user.id,
        resolvedAt: new Date(),
        resolutionNote: (note ?? "").trim().slice(0, 500) || null,
      },
    });
    await writeAudit(tx, {
      messId: issue.messId,
      userId: session.user.id,
      action: "UPDATE",
      entityType: "Issue",
      entityId: issueId,
      before: { status: "OPEN" },
      after: { status: outcome },
    });
  });

  revalidateIssues(issueId);
  return {};
}

// "সদস্য সরানোর অনুরোধ" সমস্যা থেকে সদস্য সরানো।
// Admin: সরাসরি সরায়। Editor: Admin-এর অনুমোদনের অনুরোধ পাঠায়।
export async function removeMemberFromIssueAction(issueId: string): Promise<Result & { requested?: boolean }> {
  const ctx = await context(canEdit, "এই কাজের অনুমতি শুধু Admin ও Editor-এর");
  if ("error" in ctx) return { error: ctx.error };
  const { session, membership } = ctx;

  const issue = await prisma.issue.findUnique({ where: { id: issueId } });
  if (!issue || issue.messId !== membership.messId) return { error: "সমস্যা পাওয়া যায়নি" };
  if (issue.type !== "MEMBER" || !issue.targetMembershipId) return { error: "এটি সদস্য সরানোর অনুরোধ নয়" };
  if (issue.status !== "OPEN") return { error: "এই সমস্যা আগেই বন্ধ হয়েছে" };

  const target = await prisma.membership.findUnique({ where: { id: issue.targetMembershipId } });
  if (!target || target.messId !== issue.messId) return { error: "সদস্য পাওয়া যায়নি" };

  const blocker = await removalBlocker(target);
  if (blocker) return { error: blocker };

  if (isAdmin(membership.role)) {
    await prisma.$transaction(async (tx) => {
      await performRemoval(tx, { target, actorUserId: session.user.id });
      await tx.issue.update({
        where: { id: issueId },
        data: {
          status: "RESOLVED",
          resolvedById: session.user.id,
          resolvedAt: new Date(),
          resolutionNote: "সদস্যকে mess থেকে সরানো হয়েছে",
        },
      });
    });
    revalidateIssues(issueId);
    revalidatePath("/members");
    return {};
  }

  // Editor
  const edBlock = editorRemovalBlocker(membership, target);
  if (edBlock) return { error: edBlock };
  if (await hasPendingRemoval(issue.messId, target.id)) {
    return { error: "সরানোর অনুরোধ আগেই Admin-এর কাছে পাঠানো হয়েছে" };
  }

  await prisma.$transaction(async (tx) => {
    await createRemovalRequest(tx, {
      target,
      requestedById: session.user.id,
      reason: issue.title,
      issueId,
    });
    await tx.issueComment.create({
      data: {
        issueId,
        userId: session.user.id,
        body: "সদস্যকে সরানোর অনুরোধ Admin-এর অনুমোদনের জন্য পাঠানো হয়েছে।",
      },
    });
  });

  revalidateIssues(issueId);
  revalidatePath("/approvals");
  return { requested: true };
}
