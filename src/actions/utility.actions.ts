"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { loadActiveMembership, requireSession } from "@/lib/tenant";
import { subscriptionBlock } from "@/lib/subscription";
import { canEdit, isAdmin } from "@/lib/permissions";
import { getWritableMonth } from "@/lib/month";
import { utilityInputSchema } from "@/validations/market.schema";
import { z } from "zod";

const paymentInputSchema = z.object({
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(1).max(12),
  membershipId: z.string().cuid(),
  amount: z.number().positive("পরিমাণ ০-এর বেশি হতে হবে"),
});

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

export async function addUtilityAction(input: unknown): Promise<Result> {
  const ctx = await editorContext();
  if ("error" in ctx) return { error: ctx.error };
  const { session, membership } = ctx;

  const parsed = utilityInputSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "ডেটা সঠিক নয়" };
  const { year, month } = parsed.data;
  if (!year || !month) return { error: "মাস নির্ধারণ করা যায়নি" };

  const messId = membership.messId;
  const res = await getWritableMonth(messId, { year, month, day: 1 });
  if ("error" in res) return { error: res.error };

  const amount = round2(parsed.data.amount);
  const note = parsed.data.note || null;
  const title = parsed.data.title;

  await prisma.$transaction(async (tx) => {
    const created = await tx.utilityBill.create({
      data: { messId, monthId: res.month.id, title, amount, note, createdById: session.user.id },
    });
    await writeAudit(tx, {
      messId,
      userId: session.user.id,
      action: "CREATE",
      entityType: "UtilityBill",
      entityId: created.id,
      after: { title, amount, note },
    });
  });

  revalidatePath("/utilities");
  return {};
}

export async function updateUtilityAction(billId: string, input: unknown): Promise<Result> {
  const ctx = await editorContext();
  if ("error" in ctx) return { error: ctx.error };
  const { session, membership } = ctx;

  const bill = await prisma.utilityBill.findUnique({ where: { id: billId }, include: { month: true } });
  if (!bill || bill.messId !== membership.messId) return { error: "বিল পাওয়া যায়নি" };
  if (bill.month.status === "CLOSED") return { error: "এই মাসের হিসাব বন্ধ, বদলানো যাবে না" };
  if (bill.status !== "ACTIVE") return { error: "ডিলিটের অনুরোধ চলছে বা বিল ডিলিট হয়েছে, তাই বদলানো যাবে না" };

  const parsed = utilityInputSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "ডেটা সঠিক নয়" };

  const amount = round2(parsed.data.amount);
  const note = parsed.data.note || null;
  const title = parsed.data.title;

  await prisma.$transaction(async (tx) => {
    await tx.utilityBill.update({
      where: { id: bill.id },
      data: { title, amount, note, updatedById: session.user.id },
    });
    await writeAudit(tx, {
      messId: bill.messId,
      userId: session.user.id,
      action: "UPDATE",
      entityType: "UtilityBill",
      entityId: bill.id,
      before: { title: bill.title, amount: Number(bill.amount), note: bill.note },
      after: { title, amount, note },
    });
  });

  revalidatePath("/utilities");
  return {};
}


export async function addUtilityPaymentAction(input: unknown): Promise<Result> {
  const ctx = await editorContext();
  if ("error" in ctx) return { error: ctx.error };
  const { session, membership } = ctx;

  const parsed = paymentInputSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "ডেটা সঠিক নয়" };
  const { year, month, membershipId, amount } = parsed.data;

  const messId = membership.messId;
  const res = await getWritableMonth(messId, { year, month, day: 1 });
  if ("error" in res) return { error: res.error };

  await prisma.$transaction(async (tx) => {
    const created = await tx.utilityPayment.create({
      data: {
        messId,
        monthId: res.month.id,
        membershipId,
        amount: round2(amount),
        createdById: session.user.id,
      },
    });
    await writeAudit(tx, {
      messId,
      userId: session.user.id,
      action: "CREATE",
      entityType: "UtilityPayment",
      entityId: created.id,
      after: { membershipId, amount },
    });
  });

  revalidatePath("/utilities");
  return {};
}

export async function deleteUtilityPaymentAction(paymentId: string): Promise<Result> {
  const ctx = await editorContext();
  if ("error" in ctx) return { error: ctx.error };
  const { session, membership } = ctx;

  const payment = await prisma.utilityPayment.findUnique({
    where: { id: paymentId },
    include: { month: true },
  });
  if (!payment || payment.messId !== membership.messId) return { error: "পেমেন্ট পাওয়া যায়নি" };
  if (payment.month.status === "CLOSED") return { error: "এই মাসের হিসাব বন্ধ, ডিলিট করা যাবে না" };

  await prisma.$transaction(async (tx) => {
    await tx.utilityPayment.delete({ where: { id: payment.id } });
    await writeAudit(tx, {
      messId: payment.messId,
      userId: session.user.id,
      action: "DELETE_APPROVE",
      entityType: "UtilityPayment",
      entityId: payment.id,
      before: { membershipId: payment.membershipId, amount: Number(payment.amount) },
      after: { status: "DELETED" },
    });
  });

  revalidatePath("/utilities");
  return {};
}

// Admin: সরাসরি soft delete। Editor: অনুমোদনের অনুরোধ।
export async function deleteUtilityAction(billId: string, reason?: string): Promise<Result> {
  const ctx = await editorContext();
  if ("error" in ctx) return { error: ctx.error };
  const { session, membership } = ctx;

  const bill = await prisma.utilityBill.findUnique({ where: { id: billId }, include: { month: true } });
  if (!bill || bill.messId !== membership.messId) return { error: "বিল পাওয়া যায়নি" };
  if (bill.month.status === "CLOSED") return { error: "এই মাসের হিসাব বন্ধ, ডিলিট করা যাবে না" };
  if (bill.status === "PENDING_DELETE") return { error: "ডিলিটের অনুরোধ আগেই পাঠানো হয়েছে" };
  if (bill.status !== "ACTIVE") return { error: "বিল আগেই ডিলিট হয়েছে" };

  const before = { title: bill.title, amount: Number(bill.amount) };
  const cleanReason = (reason ?? "").trim().slice(0, 200) || null;

  if (isAdmin(membership.role)) {
    await prisma.$transaction(async (tx) => {
      await tx.utilityBill.update({
        where: { id: bill.id },
        data: { status: "DELETED", deletedAt: new Date(), deletedById: session.user.id },
      });
      await writeAudit(tx, {
        messId: bill.messId,
        userId: session.user.id,
        action: "DELETE_APPROVE",
        entityType: "UtilityBill",
        entityId: bill.id,
        before,
        after: { status: "DELETED", direct: true },
      });
    });
    revalidatePath("/utilities");
    return {};
  }

  await prisma.$transaction(async (tx) => {
    await tx.utilityBill.update({
      where: { id: bill.id },
      data: { status: "PENDING_DELETE", deletedById: session.user.id },
    });
    await tx.approvalRequest.create({
      data: {
        messId: bill.messId,
        entityType: "UtilityBill",
        entityId: bill.id,
        action: "DELETE",
        reason: cleanReason,
        requestedById: session.user.id,
      },
    });
    await writeAudit(tx, {
      messId: bill.messId,
      userId: session.user.id,
      action: "DELETE_REQUEST",
      entityType: "UtilityBill",
      entityId: bill.id,
      before,
      after: { status: "PENDING_DELETE" },
    });
  });
  revalidatePath("/utilities");
  revalidatePath("/approvals");
  return { requested: true };
}
