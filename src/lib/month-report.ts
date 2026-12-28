import { prisma } from "@/lib/prisma";
import { COUNTED_STATUSES } from "@/lib/meals";

// ডিসপ্লে ও মাস বন্ধ করা, দুই জায়গায় একই হিসাব ব্যবহার হয় যেন সংখ্যা কখনো আলাদা না হয়।
//  Meal rate        = বাজার খরচ ÷ মোট মিল (guest সহ), ২ দশমিকে গোল করা
//  মিলের খরচ         = মিল × Meal rate
//  Utility ভাগ       = মোট utility ÷ সক্রিয় সদস্য (সরানো সদস্যের ভাগ নেই)
//  ব্যালেন্স          = আগের ব্যালেন্স + জমা − (মিলের খরচ + utility ভাগ)

export const round2 = (n: number) => Math.round(n * 100) / 100;
const num = (v: unknown) => Number(v ?? 0);

export type MonthReportRow = {
  id: string; // membership id
  name: string;
  isActive: boolean;
  meals: number;
  mealCost: number;
  utility: number;
  deposit: number;
  carry: number;
  balance: number;
};

// (year, month)-এর আগের সবচেয়ে সাম্প্রতিক CLOSED মাসের ব্যালেন্স।
// মাঝে কোনো OPEN মাস থাকলে ব্যালেন্স অনির্ধারিত, তখন earlierOpen ফেরত দেয়।
export async function loadCarry(messId: string, year: number, month: number) {
  const before = { OR: [{ year: { lt: year } }, { year, month: { lt: month } }] };
  const [closed, earlierOpen] = await Promise.all([
    prisma.messMonth.findFirst({
      where: { messId, status: "CLOSED", ...before },
      orderBy: [{ year: "desc" }, { month: "desc" }],
    }),
    prisma.messMonth.findFirst({
      where: { messId, status: "OPEN", ...before },
      orderBy: [{ year: "asc" }, { month: "asc" }],
    }),
  ]);

  const map = new Map<string, number>();
  if (earlierOpen || !closed) return { map, source: null, earlierOpen };

  const summaries = await prisma.memberMonthSummary.findMany({ where: { monthId: closed.id } });
  for (const s of summaries) map.set(s.membershipId, Number(s.balance));
  return { map, source: closed, earlierOpen: null };
}

export async function computeMonthReport(messId: string, year: number, month: number, monthId: string | null) {
  const counted = { in: [...COUNTED_STATUSES] };

  const [carry, activeCount] = await Promise.all([
    loadCarry(messId, year, month),
    prisma.membership.count({ where: { messId, status: "ACTIVE" } }),
  ]);

  // আগের মাস থেকে বাকি বা অগ্রিম নিয়ে যাওয়া সদস্য (সরানো হলেও) তালিকায় থাকবে, নইলে তার ব্যালেন্স হারিয়ে যেত
  const carryIds = [...carry.map.entries()].filter(([, b]) => Math.abs(b) >= 0.01).map(([id]) => id);

  const [mealGroups, depGroups, marketAgg, utilAgg, utilPayAgg, members, pend] = await Promise.all([
    monthId
      ? prisma.meal.groupBy({
          by: ["membershipId"],
          where: { messId, monthId, status: counted },
          _sum: { breakfast: true, lunch: true, dinner: true, guestBreakfast: true, guestLunch: true, guestDinner: true },
        })
      : Promise.resolve(null),
    monthId
      ? prisma.deposit.groupBy({ by: ["membershipId"], where: { messId, monthId, status: counted }, _sum: { amount: true } })
      : Promise.resolve(null),
    monthId ? prisma.marketEntry.aggregate({ where: { messId, monthId, status: counted }, _sum: { amount: true } }) : Promise.resolve(null),
    monthId ? prisma.utilityBill.aggregate({ where: { messId, monthId, status: counted }, _sum: { amount: true } }) : Promise.resolve(null),
    monthId ? prisma.utilityPayment.findMany({ where: { messId, monthId } }) : Promise.resolve([]),
    prisma.membership.findMany({
      where: {
        messId,
        OR: [
          { status: "ACTIVE" },
          ...(carryIds.length ? [{ id: { in: carryIds } }] : []),
          ...(monthId ? [{ meals: { some: { monthId } } }, { deposits: { some: { monthId } } }] : []),
        ],
      },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    }),
    monthId
      ? Promise.all([
          prisma.meal.count({ where: { messId, monthId, status: "PENDING_DELETE" } }),
          prisma.deposit.count({ where: { messId, monthId, status: "PENDING_DELETE" } }),
          prisma.marketEntry.count({ where: { messId, monthId, status: "PENDING_DELETE" } }),
          prisma.utilityBill.count({ where: { messId, monthId, status: "PENDING_DELETE" } }),
        ])
      : Promise.resolve([0, 0, 0, 0]),
  ]);

  const mealsBy = new Map<string, number>();
  for (const g of mealGroups ?? []) {
    const s = g._sum;
    mealsBy.set(
      g.membershipId,
      num(s.breakfast) + num(s.lunch) + num(s.dinner) + num(s.guestBreakfast) + num(s.guestLunch) + num(s.guestDinner)
    );
  }
  const depositBy = new Map<string, number>();
  for (const g of depGroups ?? []) depositBy.set(g.membershipId, num(g._sum.amount));

  const utilityPaymentsBy = new Map<string, number>();
  for (const p of utilPayAgg ?? []) {
    const current = utilityPaymentsBy.get(p.membershipId) ?? 0;
    utilityPaymentsBy.set(p.membershipId, round2(current + num(p.amount)));
  }

  const market = round2(num(marketAgg?._sum.amount));
  const utility = round2(num(utilAgg?._sum.amount));
  const totalMeals = [...mealsBy.values()].reduce((s, v) => s + v, 0);
  const rate = totalMeals > 0 ? round2(market / totalMeals) : 0;
  const utilityShare = activeCount > 0 ? round2(utility / activeCount) : 0;

  const rows: MonthReportRow[] = members.map((m) => {
    const isActive = m.status === "ACTIVE";
    const meals = mealsBy.get(m.id) ?? 0;
    const mealCost = round2(meals * rate);
    const paid = utilityPaymentsBy.get(m.id) ?? 0;
    const util = isActive ? Math.max(0, round2(utilityShare - paid)) : 0;
    const deposit = round2(depositBy.get(m.id) ?? 0);
    const carryIn = carry.map.get(m.id) ?? 0;
    return {
      id: m.id,
      name: m.user.name,
      isActive,
      meals,
      mealCost,
      utility: util,
      deposit,
      carry: carryIn,
      balance: round2(carryIn + deposit - mealCost - util),
    };
  });

  const totalDeposit = round2(rows.reduce((s, r) => s + r.deposit, 0));
  const totalCarry = round2(rows.reduce((s, r) => s + r.carry, 0));

  return {
    year,
    month,
    activeCount,
    market,
    utility,
    utilityShare,
    totalMeals,
    rate,
    rows,
    totalDeposit,
    totalCarry,
    missBalance: round2(totalDeposit + totalCarry - market - utility),
    carryInfo: { source: carry.source, earlierOpen: carry.earlierOpen },
    pendingDeletes: pend.reduce((s, n) => s + n, 0),
  };
}
