"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { loadActiveMembership, requireSession } from "@/lib/tenant";
import { subscriptionBlock } from "@/lib/subscription";
import { canEdit, isAdmin } from "@/lib/permissions";
import { dhakaToday, isFutureMonth, parseDateStr, toUtcDate } from "@/lib/dates";
import { MEAL_KEYS, mealTotal, toMealValues, type MealValues } from "@/lib/meals";
import { saveDaySchema } from "@/validations/meal.schema";

export type SaveDayResult = {
  error?: string;
  created?: number;
  updated?: number;
  skipped?: string[];
};

// mess সবসময় সার্ভারে নির্ধারিত হয়, ব্রাউজার থেকে আসা messId বিশ্বাস করা হয় না
async function editorContext() {
  const session = await requireSession();
  const membership = await loadActiveMembership(session.user.id);
  if (!membership) return { error: "কোনো সক্রিয় mess নেই" as const };
  if (!canEdit(membership.role)) return { error: "এন্ট্রি দেওয়ার অনুমতি আপনার নেই" as const };
  const blocked = await subscriptionBlock(membership.messId);
  if (blocked) return { error: blocked };
  return { session, membership };
}

export async function saveDayMealsAction(input: unknown): Promise<SaveDayResult> {
  const ctx = await editorContext();
  if ("error" in ctx) return { error: ctx.error };
  const { session, membership } = ctx;

  const parsed = saveDaySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "ডেটা সঠিক নয়" };
  }
  const date = parseDateStr(parsed.data.date);
  if (!date) return { error: "তারিখ সঠিক নয়" };

  const today = dhakaToday();
  if (isFutureMonth(date.year, date.month, today)) {
    return { error: "ভবিষ্যতের মাসে এন্ট্রি দেওয়া যাবে না" };
  }

  const messId = membership.messId;
  const isCurrentMonth = date.year === today.year && date.month === today.month;
  const monthKeyWhere = { messId_year_month: { messId, year: date.year, month: date.month } };

  let month = await prisma.messMonth.findUnique({ where: monthKeyWhere });
  if (!month) {
    if (!isCurrentMonth) return { error: "এই মাস খোলা হয়নি" };
    month = await prisma.messMonth.upsert({
      where: monthKeyWhere,
      update: {},
      create: { messId, year: date.year, month: date.month },
    });
  }
  if (month.status === "CLOSED") {
    return { error: "এই মাসের হিসাব বন্ধ, এন্ট্রি বদলানো যাবে না" };
  }

  const members = await prisma.membership.findMany({
    where: { messId, status: "ACTIVE" },
    select: { id: true, user: { select: { name: true } } },
  });
  const names = new Map(members.map((m) => [m.id, m.user.name]));

  const dateObj = toUtcDate(date.year, date.month, date.day);
  const existing = await prisma.meal.findMany({ where: { messId, date: dateObj } });
  const byMember = new Map(existing.map((e) => [e.membershipId, e]));

  let created = 0;
  let updated = 0;
  const skipped: string[] = [];
  const monthId = month.id;

  await prisma.$transaction(
    async (tx) => {
      for (const row of parsed.data.rows) {
        const name = names.get(row.membershipId);
        if (!name) continue; // এই mess-এর সক্রিয় সদস্য নয়

        const values: MealValues = {
          breakfast: row.breakfast,
          lunch: row.lunch,
          dinner: row.dinner,
          guestBreakfast: row.guestBreakfast,
          guestLunch: row.guestLunch,
          guestDinner: row.guestDinner,
        };
        const total = mealTotal(values);
        const ex = byMember.get(row.membershipId);

        if (!ex) {
          if (total === 0) continue;
          const c = await tx.meal.create({
            data: {
              messId,
              monthId,
              membershipId: row.membershipId,
              date: dateObj,
              ...values,
              createdById: session.user.id,
            },
          });
          await writeAudit(tx, {
            messId,
            userId: session.user.id,
            action: "CREATE",
            entityType: "Meal",
            entityId: c.id,
            after: values,
          });
          created++;
          continue;
        }

        if (ex.status === "PENDING_DELETE") {
          skipped.push(name);
          continue;
        }

        if (ex.status === "DELETED") {
          if (total === 0) continue;
          await tx.meal.update({
            where: { id: ex.id },
            data: {
              ...values,
              status: "ACTIVE",
              deletedAt: null,
              deletedById: null,
              updatedById: session.user.id,
            },
          });
          await writeAudit(tx, {
            messId,
            userId: session.user.id,
            action: "CREATE",
            entityType: "Meal",
            entityId: ex.id,
            after: { ...values, restored: true },
          });
          created++;
          continue;
        }

        // ACTIVE: বদলালে তবেই আপডেট
        const before = toMealValues(ex);
        if (MEAL_KEYS.every((k) => before[k] === values[k])) continue;
        await tx.meal.update({
          where: { id: ex.id },
          data: { ...values, updatedById: session.user.id },
        });
        await writeAudit(tx, {
          messId,
          userId: session.user.id,
          action: "UPDATE",
          entityType: "Meal",
          entityId: ex.id,
          before,
          after: values,
        });
        updated++;
      }
    },
    { timeout: 20000 }
  );

  revalidatePath("/meals");
  return { created, updated, skipped };
}

// Admin: সরাসরি soft delete। Editor: অনুমোদনের অনুরোধ।
export async function deleteMealAction(
  mealId: string,
  reason?: string
): Promise<{ error?: string; requested?: boolean }> {
  const ctx = await editorContext();
  if ("error" in ctx) return { error: ctx.error };
  const { session, membership } = ctx;

  const meal = await prisma.meal.findUnique({ where: { id: mealId }, include: { month: true } });
  if (!meal || meal.messId !== membership.messId) return { error: "এন্ট্রি পাওয়া যায়নি" };
  if (meal.month.status === "CLOSED") return { error: "এই মাসের হিসাব বন্ধ, ডিলিট করা যাবে না" };
  if (meal.status === "PENDING_DELETE") return { error: "ডিলিটের অনুরোধ আগেই পাঠানো হয়েছে" };
  if (meal.status !== "ACTIVE") return { error: "এন্ট্রি আগেই ডিলিট হয়েছে" };

  const before = toMealValues(meal);
  const cleanReason = (reason ?? "").trim().slice(0, 200) || null;

  if (isAdmin(membership.role)) {
    await prisma.$transaction(async (tx) => {
      await tx.meal.update({
        where: { id: meal.id },
        data: { status: "DELETED", deletedAt: new Date(), deletedById: session.user.id },
      });
      await writeAudit(tx, {
        messId: meal.messId,
        userId: session.user.id,
        action: "DELETE_APPROVE",
        entityType: "Meal",
        entityId: meal.id,
        before,
        after: { status: "DELETED", direct: true },
      });
    });
    revalidatePath("/meals");
    return {};
  }

  await prisma.$transaction(async (tx) => {
    await tx.meal.update({
      where: { id: meal.id },
      data: { status: "PENDING_DELETE", deletedById: session.user.id },
    });
    await tx.approvalRequest.create({
      data: {
        messId: meal.messId,
        entityType: "Meal",
        entityId: meal.id,
        action: "DELETE",
        reason: cleanReason,
        requestedById: session.user.id,
      },
    });
    await writeAudit(tx, {
      messId: meal.messId,
      userId: session.user.id,
      action: "DELETE_REQUEST",
      entityType: "Meal",
      entityId: meal.id,
      before,
      after: { status: "PENDING_DELETE" },
    });
  });
  revalidatePath("/meals");
  revalidatePath("/approvals");
  return { requested: true };
}
