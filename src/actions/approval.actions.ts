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

  return { session, request };
}

function done(): Result {
  revalidatePath("/approvals");
  revalidatePath("/meals");
  return {};
}

export async function approveRequestAction(requestId: string): Promise<Result> {
  const ctx = await loadRequest(requestId);
  if ("error" in ctx) return { error: ctx.error };
  const { session, request } = ctx;

  // এখন শুধু Meal-এর DELETE সমর্থিত; অন্য sheet পরে যুক্ত হবে
  if (request.entityType !== "Meal" || request.action !== "DELETE") {
    return { error: "এই ধরনের অনুরোধ এখনও সমর্থিত নয়" };
  }

  const meal = await prisma.meal.findUnique({ where: { id: request.entityId }, include: { month: true } });
  if (!meal || meal.messId !== request.messId) return { error: "এন্ট্রি পাওয়া যায়নি" };
  if (meal.month.status === "CLOSED") {
    return { error: "মাসের হিসাব বন্ধ হয়ে গেছে, তাই অনুমোদন করা যাবে না। অনুরোধ বাতিল করুন" };
  }

  await prisma.$transaction(async (tx) => {
    await tx.meal.update({
      where: { id: meal.id },
      data: { status: "DELETED", deletedAt: new Date() },
    });
    await tx.approvalRequest.update({
      where: { id: request.id },
      data: { status: "APPROVED", reviewedById: session.user.id, reviewedAt: new Date() },
    });
    await writeAudit(tx, {
      messId: request.messId,
      userId: session.user.id,
      action: "DELETE_APPROVE",
      entityType: "Meal",
      entityId: meal.id,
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

  if (request.entityType !== "Meal" || request.action !== "DELETE") {
    return { error: "এই ধরনের অনুরোধ এখনও সমর্থিত নয়" };
  }

  await prisma.$transaction(async (tx) => {
    await tx.meal.updateMany({
      where: { id: request.entityId, messId: request.messId, status: "PENDING_DELETE" },
      data: { status: "ACTIVE", deletedById: null, deletedAt: null },
    });
    await tx.approvalRequest.update({
      where: { id: request.id },
      data: { status: "REJECTED", reviewedById: session.user.id, reviewedAt: new Date() },
    });
    await writeAudit(tx, {
      messId: request.messId,
      userId: session.user.id,
      action: "DELETE_REJECT",
      entityType: "Meal",
      entityId: request.entityId,
      before: { status: "PENDING_DELETE" },
      after: { status: "ACTIVE" },
    });
  });
  return done();
}
