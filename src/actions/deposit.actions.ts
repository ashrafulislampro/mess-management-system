"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { loadActiveMembership, requireSession } from "@/lib/tenant";
import { subscriptionBlock } from "@/lib/subscription";
import { canEdit, isAdmin } from "@/lib/permissions";
import { dhakaToday, parseDateStr, toDateStr, toUtcDate } from "@/lib/dates";
import { getWritableMonth } from "@/lib/month";
import { depositInputSchema } from "@/validations/deposit.schema";

type Result = { error?: string; requested?: boolean };

async function editorContext() {
  const session = await requireSession();
  const membership = await loadActiveMembership(session.user.id);
  if (!membership) return { error: "কোনো সক্রিয় mess নেই" as const };
  if (!canEdit(membership.role)) return { error: "এন্ট্রি দেওয়ার অনুমতি আপনার নেই" as const };
  const blocked = await subscriptionBlock(membership.messId);
  if (blocked) return { error: blocked };
  return { session, membership };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function isFutureDate(d: { year: number; month: number; day: number }) {
  const t = dhakaToday();
  return toDateStr(d.year, d.month, d.day) > toDateStr(t.year, t.month, t.day);
}

export async function addDepositAction(input: unknown): Promise<Result> {
  const ctx = await editorContext();
  if ("error" in ctx) return { error: ctx.error };
  const { session, membership } = ctx;

  const parsed = depositInputSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "ডেটা সঠিক নয়" };
  if (!parsed.data.membershipId) return { error: "সদস্য বাছুন" };

  const date = parseDateStr(parsed.data.date);
  if (!date) return { error: "তারিখ সঠিক নয়" };
  if (isFutureDate(date)) return { error: "ভবিষ্যতের তারিখে জমা দেওয়া যাবে না" };

  const messId = membership.messId;
  const target = await prisma.membership.findUnique({ where: { id: parsed.data.membershipId } });
  if (!target || target.messId !== messId || target.status !== "ACTIVE") {
    return { error: "এই সদস্য সক্রিয় নন" };
  }

  const res = await getWritableMonth(messId, date);
  if ("error" in res) return { error: res.error };

  const amount = round2(parsed.data.amount);
  const note = parsed.data.note || null;

  await prisma.$transaction(async (tx) => {
    const created = await tx.deposit.create({
      data: {
        messId,
        monthId: res.month.id,
        membershipId: target.id,
        date: toUtcDate(date.year, date.month, date.day),
        amount,
        note,
        createdById: session.user.id,
      },
    });
    await writeAudit(tx, {
      messId,
      userId: session.user.id,
      action: "CREATE",
      entityType: "Deposit",
      entityId: created.id,
      after: { membershipId: target.id, amount, date: parsed.data.date, note },
    });
  });

  revalidatePath("/balance");
  return {};
}

export async function updateDepositAction(depositId: string, input: unknown): Promise<Result> {
  const ctx = await editorContext();
  if ("error" in ctx) return { error: ctx.error };
  const { session, membership } = ctx;

  const dep = await prisma.deposit.findUnique({ where: { id: depositId }, include: { month: true } });
  if (!dep || dep.messId !== membership.messId) return { error: "এন্ট্রি পাওয়া যায়নি" };
  if (dep.month.status === "CLOSED") return { error: "এই মাসের হিসাব বন্ধ, বদলানো যাবে না" };
  if (dep.status !== "ACTIVE") return { error: "ডিলিটের অনুরোধ চলছে বা এন্ট্রি ডিলিট হয়েছে, তাই বদলানো যাবে না" };

  const parsed = depositInputSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "ডেটা সঠিক নয়" };

  const date = parseDateStr(parsed.data.date);
  if (!date) return { error: "তারিখ সঠিক নয়" };
  if (date.year !== dep.month.year || date.month !== dep.month.month) {
    return { error: "তারিখ একই মাসের মধ্যে হতে হবে" };
  }
  if (isFutureDate(date)) return { error: "ভবিষ্যতের তারিখে জমা দেওয়া যাবে না" };

  const amount = round2(parsed.data.amount);
  const note = parsed.data.note || null;
  const oldDate = dep.date;

  await prisma.$transaction(async (tx) => {
    await tx.deposit.update({
      where: { id: dep.id },
      data: {
        amount,
        note,
        date: toUtcDate(date.year, date.month, date.day),
        updatedById: session.user.id,
      },
    });
    await writeAudit(tx, {
      messId: dep.messId,
      userId: session.user.id,
      action: "UPDATE",
      entityType: "Deposit",
      entityId: dep.id,
      before: {
        amount: Number(dep.amount),
        date: toDateStr(oldDate.getUTCFullYear(), oldDate.getUTCMonth() + 1, oldDate.getUTCDate()),
        note: dep.note,
      },
      after: { amount, date: parsed.data.date, note },
    });
  });

  revalidatePath("/balance");
  return {};
}

// Admin: সরাসরি soft delete। Editor: অনুমোদনের অনুরোধ।
export async function deleteDepositAction(depositId: string, reason?: string): Promise<Result> {
  const ctx = await editorContext();
  if ("error" in ctx) return { error: ctx.error };
  const { session, membership } = ctx;

  const dep = await prisma.deposit.findUnique({ where: { id: depositId }, include: { month: true } });
  if (!dep || dep.messId !== membership.messId) return { error: "এন্ট্রি পাওয়া যায়নি" };
  if (dep.month.status === "CLOSED") return { error: "এই মাসের হিসাব বন্ধ, ডিলিট করা যাবে না" };
  if (dep.status === "PENDING_DELETE") return { error: "ডিলিটের অনুরোধ আগেই পাঠানো হয়েছে" };
  if (dep.status !== "ACTIVE") return { error: "এন্ট্রি আগেই ডিলিট হয়েছে" };

  const before = { amount: Number(dep.amount), membershipId: dep.membershipId };
  const cleanReason = (reason ?? "").trim().slice(0, 200) || null;

  if (isAdmin(membership.role)) {
    await prisma.$transaction(async (tx) => {
      await tx.deposit.update({
        where: { id: dep.id },
        data: { status: "DELETED", deletedAt: new Date(), deletedById: session.user.id },
      });
      await writeAudit(tx, {
        messId: dep.messId,
        userId: session.user.id,
        action: "DELETE_APPROVE",
        entityType: "Deposit",
        entityId: dep.id,
        before,
        after: { status: "DELETED", direct: true },
      });
    });
    revalidatePath("/balance");
    return {};
  }

  await prisma.$transaction(async (tx) => {
    await tx.deposit.update({
      where: { id: dep.id },
      data: { status: "PENDING_DELETE", deletedById: session.user.id },
    });
    await tx.approvalRequest.create({
      data: {
        messId: dep.messId,
        entityType: "Deposit",
        entityId: dep.id,
        action: "DELETE",
        reason: cleanReason,
        requestedById: session.user.id,
      },
    });
    await writeAudit(tx, {
      messId: dep.messId,
      userId: session.user.id,
      action: "DELETE_REQUEST",
      entityType: "Deposit",
      entityId: dep.id,
      before,
      after: { status: "PENDING_DELETE" },
    });
  });
  revalidatePath("/balance");
  revalidatePath("/approvals");
  return { requested: true };
}
