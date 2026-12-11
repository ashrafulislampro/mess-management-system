"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { getAdminMembership, requireSession } from "@/lib/tenant";

type Result = { error?: string };

async function loadRequest(requestId: string) {
  const session = await requireSession();
  const request = await prisma.approvalRequest.findUnique({ where: { id: requestId } });
  if (!request) return { error: "অনুরোধ পাওয়া যায়নি" as const };

  const admin = await getAdminMembership(session.user.id, request.messId);
  if (!admin) return { error: "এই কাজের অনুমতি শুধু Admin-এর" as const };
  if (request.status !== "PENDING") return { error: "এই অনুরোধ আগেই নিষ্পত্তি হয়েছে" as const };
  if (request.action !== "DELETE" || !["Meal", "Deposit"].includes(request.entityType)) {
    return { error: "এই ধরনের অনুরোধ এখনও সমর্থিত নয়" as const };
  }

  return { session, request };
}

function done(): Result {
  revalidatePath("/approvals");
  revalidatePath("/meals");
  revalidatePath("/balance");
  return {};
}

export async function approveRequestAction(requestId: string): Promise<Result> {
  const ctx = await loadRequest(requestId);
  if ("error" in ctx) return { error: ctx.error };
  const { session, request } = ctx;

  const closedMsg = "মাসের হিসাব বন্ধ হয়ে গেছে, তাই অনুমোদন করা যাবে না। অনুরোধ বাতিল করুন";

  if (request.entityType === "Meal") {
    const rec = await prisma.meal.findUnique({ where: { id: request.entityId }, include: { month: true } });
    if (!rec || rec.messId !== request.messId) return { error: "এন্ট্রি পাওয়া যায়নি" };
    if (rec.month.status === "CLOSED") return { error: closedMsg };

    await prisma.$transaction(async (tx) => {
      await tx.meal.update({ where: { id: rec.id }, data: { status: "DELETED", deletedAt: new Date() } });
      await tx.approvalRequest.update({
        where: { id: request.id },
        data: { status: "APPROVED", reviewedById: session.user.id, reviewedAt: new Date() },
      });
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

  // Deposit
  const rec = await prisma.deposit.findUnique({ where: { id: request.entityId }, include: { month: true } });
  if (!rec || rec.messId !== request.messId) return { error: "এন্ট্রি পাওয়া যায়নি" };
  if (rec.month.status === "CLOSED") return { error: closedMsg };

  await prisma.$transaction(async (tx) => {
    await tx.deposit.update({ where: { id: rec.id }, data: { status: "DELETED", deletedAt: new Date() } });
    await tx.approvalRequest.update({
      where: { id: request.id },
      data: { status: "APPROVED", reviewedById: session.user.id, reviewedAt: new Date() },
    });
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

export async function rejectRequestAction(requestId: string): Promise<Result> {
  const ctx = await loadRequest(requestId);
  if ("error" in ctx) return { error: ctx.error };
  const { session, request } = ctx;

  await prisma.$transaction(async (tx) => {
    const restore = {
      where: { id: request.entityId, messId: request.messId, status: "PENDING_DELETE" as const },
      data: { status: "ACTIVE" as const, deletedById: null, deletedAt: null },
    };
    if (request.entityType === "Meal") await tx.meal.updateMany(restore);
    else await tx.deposit.updateMany(restore);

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
