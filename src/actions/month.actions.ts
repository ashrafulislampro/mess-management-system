"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { getAdminMembership, loadActiveMembership, requireSession } from "@/lib/tenant";
import { dhakaToday, isFutureMonth, shiftMonth } from "@/lib/dates";
import { computeMonthReport, round2 } from "@/lib/month-report";

type Result = { error?: string };

async function adminContext() {
  const session = await requireSession();
  const membership = await loadActiveMembership(session.user.id);
  if (!membership) return { error: "কোনো সক্রিয় mess নেই" as const };
  const admin = await getAdminMembership(session.user.id, membership.messId);
  if (!admin) return { error: "মাস বন্ধ বা পুনরায় খোলার অনুমতি শুধু Admin-এর" as const };
  return { session, messId: membership.messId };
}

function revalidateAll() {
  for (const p of ["/month-close", "/dashboard", "/meals", "/balance", "/market", "/utilities", "/approvals"]) {
    revalidatePath(p);
  }
}

export async function closeMonthAction(year: number, month: number): Promise<Result> {
  const ctx = await adminContext();
  if ("error" in ctx) return { error: ctx.error };
  const { session, messId } = ctx;

  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return { error: "মাস সঠিক নয়" };
  }

  if (isFutureMonth(year, month, dhakaToday())) return { error: "ভবিষ্যতের মাস বন্ধ করা যায় না" };

  const where = { messId_year_month: { messId, year, month } };
  const messMonth = await prisma.messMonth.findUnique({ where });
  if (!messMonth) return { error: "এই মাস খোলা হয়নি" };
  if (messMonth.status !== "OPEN") return { error: "এই মাস আগেই বন্ধ করা হয়েছে" };

  // হিসাব বন্ধ করার আগে সব শর্ত সার্ভারে আবার যাচাই
  const report = await computeMonthReport(messId, year, month, messMonth.id);

  if (report.carryInfo.earlierOpen) {
    const e = report.carryInfo.earlierOpen;
    return { error: `আগে পুরোনো মাস (${e.year}-${String(e.month).padStart(2, "0")}) বন্ধ করুন, নইলে ব্যালেন্স carry forward হবে না` };
  }
  if (report.pendingDeletes > 0) {
    return { error: `${report.pendingDeletes}টি ডিলিট-অনুরোধ অপেক্ষমাণ। আগে /approvals-এ সেগুলোর সিদ্ধান্ত নিন` };
  }
  if (report.totalMeals === 0 && report.market > 0) {
    return { error: "এই মাসে কোনো মিল নেই, কিন্তু বাজার খরচ আছে। Meal rate হিসাব করা যাচ্ছে না" };
  }

  const nextYm = shiftMonth(year, month, 1);
  const today = dhakaToday();
  const closedAt = new Date();

  try {
    await prisma.$transaction(
      async (tx) => {
        // দুবার ক্লিক বা একসাথে দুজন Admin: কেবল একজনের হাতে OPEN থেকে CLOSED হবে
        const claimed = await tx.messMonth.updateMany({
          where: { id: messMonth.id, status: "OPEN" },
          data: {
            status: "CLOSED",
            totalMeals: report.totalMeals,
            totalCost: round2(report.market + report.utility),
            mealRate: report.rate,
            closedAt,
            closedById: session.user.id,
          },
        });
        if (claimed.count === 0) throw new Error("ALREADY_CLOSED");

        await tx.memberMonthSummary.deleteMany({ where: { monthId: messMonth.id } });
        await tx.memberMonthSummary.createMany({
          data: report.rows.map((r) => ({
            messId,
            monthId: messMonth.id,
            membershipId: r.id,
            totalMeals: r.meals,
            mealCost: r.mealCost,
            utilityShare: r.utility,
            totalCost: round2(r.mealCost + r.utility),
            totalDeposit: r.deposit,
            carryIn: r.carry,
            balance: r.balance,
          })),
        });

        // পরের মাস যদি শুরু হয়ে গিয়ে থাকে, সেটি খুলে দেওয়া হয়। ভবিষ্যতের মাস প্রথম এন্ট্রির সময় নিজে খুলবে।
        if (!isFutureMonth(nextYm.year, nextYm.month, today)) {
          await tx.messMonth.upsert({
            where: { messId_year_month: { messId, year: nextYm.year, month: nextYm.month } },
            update: {},
            create: { messId, year: nextYm.year, month: nextYm.month },
          });
        }

        await writeAudit(tx, {
          messId,
          userId: session.user.id,
          action: "MONTH_CLOSE",
          entityType: "MessMonth",
          entityId: messMonth.id,
          before: { status: "OPEN" },
          after: {
            status: "CLOSED",
            year,
            month,
            mealRate: report.rate,
            totalMeals: report.totalMeals,
            market: report.market,
            utility: report.utility,
          },
        });
      },
      { timeout: 20000 }
    );
  } catch (e) {
    if (e instanceof Error && e.message === "ALREADY_CLOSED") return { error: "এই মাস আগেই বন্ধ করা হয়েছে" };
    throw e;
  }

  revalidateAll();
  return {};
}

// ভুল হয়ে গেলে সবচেয়ে সাম্প্রতিক বন্ধ মাসটি আবার খোলা যায়
export async function reopenMonthAction(year: number, month: number): Promise<Result> {
  const ctx = await adminContext();
  if ("error" in ctx) return { error: ctx.error };
  const { session, messId } = ctx;

  const messMonth = await prisma.messMonth.findUnique({ where: { messId_year_month: { messId, year, month } } });
  if (!messMonth) return { error: "মাস পাওয়া যায়নি" };
  if (messMonth.status !== "CLOSED") return { error: "এই মাস বন্ধ নয়" };

  const later = await prisma.messMonth.findFirst({
    where: { messId, status: "CLOSED", OR: [{ year: { gt: year } }, { year, month: { gt: month } }] },
  });
  if (later) {
    return { error: `পরের মাস (${later.year}-${String(later.month).padStart(2, "0")}) বন্ধ আছে। আগে সেটি আবার খুলুন` };
  }

  await prisma.$transaction(async (tx) => {
    await tx.memberMonthSummary.deleteMany({ where: { monthId: messMonth.id } });
    await tx.messMonth.update({
      where: { id: messMonth.id },
      data: { status: "OPEN", totalMeals: null, totalCost: null, mealRate: null, closedAt: null, closedById: null },
    });
    await writeAudit(tx, {
      messId,
      userId: session.user.id,
      action: "UPDATE",
      entityType: "MessMonth",
      entityId: messMonth.id,
      before: { status: "CLOSED", mealRate: messMonth.mealRate !== null ? Number(messMonth.mealRate) : null },
      after: { status: "OPEN", reopened: true, year, month },
    });
  });

  revalidateAll();
  return {};
}
