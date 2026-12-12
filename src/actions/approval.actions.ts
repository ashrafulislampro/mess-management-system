"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { getAdminMembership, requireSession } from "@/lib/tenant";
import { performRemoval, removalBlocker } from "@/lib/member-removal";

type Result = { error?: string };

const SUPPORTED = ["Meal", "Deposit", "MarketEntry", "UtilityBill", "Membership"];

function issueIdOf(payload: unknown): string | null {
  if (payload && typeof payload === "object" && "issueId" in payload) {
    const v = (payload as { issueId?: unknown }).issueId;
    return typeof v === "string" ? v : null;
  }
  return null;
}

async function loadRequest(requestId: string) {
  const session = await requireSession();
  const request = await prisma.approvalRequest.findUnique({ where: { id: requestId } });
  if (!request) return { error: "অনুরোধ পাওয়া যায়নি" as const };

  const admin = await getAdminMembership(session.user.id, request.messId);
  if (!admin) return { error: "এই কাজের অনুমতি শুধু Admin-এর" as const };
  if (request.status !== "PENDING") return { error: "এই অনুরোধ আগেই নিষ্পত্তি হয়েছে" as const };
  if (request.action !== "DELETE" || !SUPPORTED.includes(request.entityType)) {
    return { error: "এই ধরনের অনুরোধ এখনও সমর্থিত নয়" as const };
  }

  return { session, request };
}

function done(): Result {
  revalidatePath("/approvals");
  revalidatePath("/meals");
  revalidatePath("/balance");
  revalidatePath("/market");
  revalidatePath("/utilities");
  revalidatePath("/members");
  revalidatePath("/issues");
  return {};
}

export async function approveRequestAction(requestId: string): Promise<Result> {
  const ctx = await loadRequest(requestId);
  if ("error" in ctx) return { error: ctx.error };
  const { session, request } = ctx;

  const closedMsg = "মাসের হিসাব বন্ধ হয়ে গেছে, তাই অনুমোদন করা যাবে না। অনুরোধ বাতিল করুন";
  const approve = {
    where: { id: request.id },
    data: { status: "APPROVED" as const, reviewedById: session.user.id, reviewedAt: new Date() },
  };

  if (request.entityType === "Meal") {
    const rec = await prisma.meal.findUnique({ where: { id: request.entityId }, include: { month: true } });
    if (!rec || rec.messId !== request.messId) return { error: "এন্ট্রি পাওয়া যায়নি" };
    if (rec.month.status === "CLOSED") return { error: closedMsg };

    await prisma.$transaction(async (tx) => {
      await tx.meal.update({ where: { id: rec.id }, data: { status: "DELETED", deletedAt: new Date() } });
      await tx.approvalRequest.update(approve);
      await writeAudit(tx, {
        messId: request.messId,
        userId: session.user.id,
        action: "DELETE_APPROVE",
        entityType: "Meal",
        entityId: rec.id,
        before: { status: "PENDING_DELETE" },
        after: { status: "DELETED" },
      });
    });
    return done();
  }

  if (request.entityType === "Deposit") {
    const rec = await prisma.deposit.findUnique({ where: { id: request.entityId }, include: { month: true } });
    if (!rec || rec.messId !== request.messId) return { error: "এন্ট্রি পাওয়া যায়নি" };
    if (rec.month.status === "CLOSED") return { error: closedMsg };

    await prisma.$transaction(async (tx) => {
      await tx.deposit.update({ where: { id: rec.id }, data: { status: "DELETED", deletedAt: new Date() } });
      await tx.approvalRequest.update(approve);
      await writeAudit(tx, {
        messId: request.messId,
        userId: session.user.id,
        action: "DELETE_APPROVE",
        entityType: "Deposit",
        entityId: rec.id,
        before: { status: "PENDING_DELETE" },
        after: { status: "DELETED" },
      });
    });
    return done();
  }

  if (request.entityType === "MarketEntry") {
    const rec = await prisma.marketEntry.findUnique({ where: { id: request.entityId }, include: { month: true } });
    if (!rec || rec.messId !== request.messId) return { error: "এন্ট্রি পাওয়া যায়নি" };
    if (rec.month.status === "CLOSED") return { error: closedMsg };

    await prisma.$transaction(async (tx) => {
      await tx.marketEntry.update({ where: { id: rec.id }, data: { status: "DELETED", deletedAt: new Date() } });
      await tx.approvalRequest.update(approve);
      await writeAudit(tx, {
        messId: request.messId,
        userId: session.user.id,
        action: "DELETE_APPROVE",
        entityType: "MarketEntry",
        entityId: rec.id,
        before: { status: "PENDING_DELETE" },
        after: { status: "DELETED" },
      });
    });
    return done();
  }

  if (request.entityType === "UtilityBill") {
    const rec = await prisma.utilityBill.findUnique({ where: { id: request.entityId }, include: { month: true } });
    if (!rec || rec.messId !== request.messId) return { error: "বিল পাওয়া যায়নি" };
    if (rec.month.status === "CLOSED") return { error: closedMsg };

    await prisma.$transaction(async (tx) => {
      await tx.utilityBill.update({ where: { id: rec.id }, data: { status: "DELETED", deletedAt: new Date() } });
      await tx.approvalRequest.update(approve);
      await writeAudit(tx, {
        messId: request.messId,
        userId: session.user.id,
        action: "DELETE_APPROVE",
        entityType: "UtilityBill",
        entityId: rec.id,
        before: { status: "PENDING_DELETE" },
        after: { status: "DELETED" },
      });
    });
    return done();
  }

  // Membership: সদস্যকে mess থেকে সরানো
  const target = await prisma.membership.findUnique({ where: { id: request.entityId } });
  if (!target || target.messId !== request.messId) return { error: "সদস্য পাওয়া যায়নি" };
  const blocker = await removalBlocker(target);
  if (blocker) return { error: `${blocker}। অনুরোধ বাতিল করুন` };

  const issueId = issueIdOf(request.payload);
  await prisma.$transaction(async (tx) => {
    await performRemoval(tx, { target, actorUserId: session.user.id });
    await tx.approvalRequest.update(approve);
    if (issueId) {
      // এই অনুরোধ কোনো সমস্যা থেকে এলে সেটিও সমাধান হয়ে যায়
      await tx.issue.updateMany({
        where: { id: issueId, messId: request.messId, status: "OPEN" },
        data: {
          status: "RESOLVED",
          resolvedById: session.user.id,
          resolvedAt: new Date(),
          resolutionNote: "Admin সদস্য সরানোর অনুমোদন দিয়েছেন",
        },
      });
    }
  });
  return done();
}

export async function rejectRequestAction(requestId: string): Promise<Result> {
  const ctx = await loadRequest(requestId);
  if ("error" in ctx) return { error: ctx.error };
  const { session, request } = ctx;

  await prisma.$transaction(async (tx) => {
    if (["Meal", "Deposit", "MarketEntry", "UtilityBill"].includes(request.entityType)) {
      const restore = {
        where: { id: request.entityId, messId: request.messId, status: "PENDING_DELETE" as const },
        data: { status: "ACTIVE" as const, deletedById: null, deletedAt: null },
      };
      if (request.entityType === "Meal") await tx.meal.updateMany(restore);
      else if (request.entityType === "Deposit") await tx.deposit.updateMany(restore);
      else if (request.entityType === "MarketEntry") await tx.marketEntry.updateMany(restore);
      else await tx.utilityBill.updateMany(restore);
    } else {
      // Membership: সদস্য আগের মতোই থাকে; সংশ্লিষ্ট সমস্যায় জানিয়ে রাখা হয়
      const issueId = issueIdOf(request.payload);
      if (issueId) {
        await tx.issueComment.create({
          data: {
            issueId,
            userId: session.user.id,
            body: "Admin সদস্য সরানোর অনুরোধ বাতিল করেছেন।",
          },
        });
      }
    }

    await tx.approvalRequest.update({
      where: { id: request.id },
      data: { status: "REJECTED", reviewedById: session.user.id, reviewedAt: new Date() },
    });
    await writeAudit(tx, {
      messId: request.messId,
      userId: session.user.id,
      action: "DELETE_REJECT",
      entityType: request.entityType,
      entityId: request.entityId,
      before: { status: "PENDING_DELETE" },
      after: { status: "ACTIVE" },
    });
  });
  return done();
}
