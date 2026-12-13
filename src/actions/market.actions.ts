"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { loadActiveMembership, requireSession } from "@/lib/tenant";
import { subscriptionBlock } from "@/lib/subscription";
import { canEdit, isAdmin } from "@/lib/permissions";
import { dhakaToday, parseDateStr, toDateStr, toUtcDate } from "@/lib/dates";
import { getWritableMonth } from "@/lib/month";
import { marketInputSchema } from "@/validations/market.schema";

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
const ds = (d: Date) => toDateStr(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());

function isFutureDate(d: { year: number; month: number; day: number }) {
  const t = dhakaToday();
  return toDateStr(d.year, d.month, d.day) > toDateStr(t.year, t.month, t.day);
}

// বাজারকারী এই mess-এর সক্রিয় সদস্য কি না
async function checkShopper(messId: string, shopperId?: string) {
  if (!shopperId) return null;
  const m = await prisma.membership.findUnique({ where: { id: shopperId } });
  if (!m || m.messId !== messId || m.status !== "ACTIVE") return "বাজারকারী সক্রিয় সদস্য নন";
  return null;
}

export async function addMarketAction(input: unknown): Promise<Result> {
  const ctx = await editorContext();
  if ("error" in ctx) return { error: ctx.error };
  const { session, membership } = ctx;

  const parsed = marketInputSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "ডেটা সঠিক নয়" };

  const date = parseDateStr(parsed.data.date);
  if (!date) return { error: "তারিখ সঠিক নয়" };
  if (isFutureDate(date)) return { error: "ভবিষ্যতের তারিখে বাজারের এন্ট্রি দেওয়া যাবে না" };

  const messId = membership.messId;
  const shopperErr = await checkShopper(messId, parsed.data.shopperId);
  if (shopperErr) return { error: shopperErr };

  const res = await getWritableMonth(messId, date);
  if ("error" in res) return { error: res.error };

  const amount = round2(parsed.data.amount);
  const description = parsed.data.description || null;
  const shopperId = parsed.data.shopperId || null;

  await prisma.$transaction(async (tx) => {
    const created = await tx.marketEntry.create({
      data: {
        messId,
        monthId: res.month.id,
        shopperId,
        date: toUtcDate(date.year, date.month, date.day),
        description,
        amount,
        createdById: session.user.id,
      },
    });
    await writeAudit(tx, {
      messId,
      userId: session.user.id,
      action: "CREATE",
      entityType: "MarketEntry",
      entityId: created.id,
      after: { amount, date: parsed.data.date, shopperId, description },
    });
  });

  revalidatePath("/market");
  return {};
}

export async function updateMarketAction(entryId: string, input: unknown): Promise<Result> {
  const ctx = await editorContext();
  if ("error" in ctx) return { error: ctx.error };
  const { session, membership } = ctx;

  const entry = await prisma.marketEntry.findUnique({ where: { id: entryId }, include: { month: true } });
  if (!entry || entry.messId !== membership.messId) return { error: "এন্ট্রি পাওয়া যায়নি" };
  if (entry.month.status === "CLOSED") return { error: "এই মাসের হিসাব বন্ধ, বদলানো যাবে না" };
  if (entry.status !== "ACTIVE") return { error: "ডিলিটের অনুরোধ চলছে বা এন্ট্রি ডিলিট হয়েছে, তাই বদলানো যাবে না" };

  const parsed = marketInputSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "ডেটা সঠিক নয়" };

  const date = parseDateStr(parsed.data.date);
  if (!date) return { error: "তারিখ সঠিক নয়" };
  if (date.year !== entry.month.year || date.month !== entry.month.month) {
    return { error: "তারিখ একই মাসের মধ্যে হতে হবে" };
  }
  if (isFutureDate(date)) return { error: "ভবিষ্যতের তারিখে বাজারের এন্ট্রি দেওয়া যাবে না" };

  const shopperErr = await checkShopper(entry.messId, parsed.data.shopperId);
  if (shopperErr) return { error: shopperErr };

  const amount = round2(parsed.data.amount);
  const description = parsed.data.description || null;
  const shopperId = parsed.data.shopperId || null;

  await prisma.$transaction(async (tx) => {
    await tx.marketEntry.update({
      where: { id: entry.id },
      data: {
        amount,
        description,
        shopperId,
        date: toUtcDate(date.year, date.month, date.day),
        updatedById: session.user.id,
      },
    });
    await writeAudit(tx, {
      messId: entry.messId,
      userId: session.user.id,
      action: "UPDATE",
      entityType: "MarketEntry",
      entityId: entry.id,
      before: { amount: Number(entry.amount), date: ds(entry.date), shopperId: entry.shopperId, description: entry.description },
      after: { amount, date: parsed.data.date, shopperId, description },
    });
  });

  revalidatePath("/market");
  return {};
}

// Admin: সরাসরি soft delete। Editor: অনুমোদনের অনুরোধ।
export async function deleteMarketAction(entryId: string, reason?: string): Promise<Result> {
  const ctx = await editorContext();
  if ("error" in ctx) return { error: ctx.error };
  const { session, membership } = ctx;

  const entry = await prisma.marketEntry.findUnique({ where: { id: entryId }, include: { month: true } });
  if (!entry || entry.messId !== membership.messId) return { error: "এন্ট্রি পাওয়া যায়নি" };
  if (entry.month.status === "CLOSED") return { error: "এই মাসের হিসাব বন্ধ, ডিলিট করা যাবে না" };
  if (entry.status === "PENDING_DELETE") return { error: "ডিলিটের অনুরোধ আগেই পাঠানো হয়েছে" };
  if (entry.status !== "ACTIVE") return { error: "এন্ট্রি আগেই ডিলিট হয়েছে" };

  const before = { amount: Number(entry.amount), date: ds(entry.date) };
  const cleanReason = (reason ?? "").trim().slice(0, 200) || null;

  if (isAdmin(membership.role)) {
    await prisma.$transaction(async (tx) => {
      await tx.marketEntry.update({
        where: { id: entry.id },
        data: { status: "DELETED", deletedAt: new Date(), deletedById: session.user.id },
      });
      await writeAudit(tx, {
        messId: entry.messId,
        userId: session.user.id,
        action: "DELETE_APPROVE",
        entityType: "MarketEntry",
        entityId: entry.id,
        before,
        after: { status: "DELETED", direct: true },
      });
    });
    revalidatePath("/market");
    return {};
  }

  await prisma.$transaction(async (tx) => {
    await tx.marketEntry.update({
      where: { id: entry.id },
      data: { status: "PENDING_DELETE", deletedById: session.user.id },
    });
    await tx.approvalRequest.create({
      data: {
        messId: entry.messId,
        entityType: "MarketEntry",
        entityId: entry.id,
        action: "DELETE",
        reason: cleanReason,
        requestedById: session.user.id,
      },
    });
    await writeAudit(tx, {
      messId: entry.messId,
      userId: session.user.id,
      action: "DELETE_REQUEST",
      entityType: "MarketEntry",
      entityId: entry.id,
      before,
      after: { status: "PENDING_DELETE" },
    });
  });
  revalidatePath("/market");
  revalidatePath("/approvals");
  return { requested: true };
}
