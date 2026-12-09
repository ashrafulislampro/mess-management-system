/**
 * Mess Management System — Seed Script
 *
 * তৈরি করে:
 *  1. Super Admin (Ashraful)
 *  2. ডেমো mess (invite code: DEMO2026) + ৬ জন active member + ১ জন pending member
 *  3. আগের ৩ মাস (CLOSED, summary + carry forward সহ) ও চলতি মাস (OPEN)
 *  4. Meal, Deposit, Market, Utility ডেমো ডেটা
 *  5. একটি pending approval ও কিছু audit log
 *  6. Demo mess-এর জন্য FREE subscription (ACTIVE)
 *
 * চালানো: npx prisma db seed
 * আবার চালালে শুধু ডেমো mess মুছে নতুন করে তৈরি হয়; অন্য কোনো mess-এর ডেটা ছোঁয়া হয় না।
 */

import { MembershipStatus, MessRole, PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

// ---------- কনফিগ ----------
const ADMIN_NAME = process.env.SEED_ADMIN_NAME ?? "Ashraful Islam";
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@mess.local";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "Admin@12345";
const DEMO_PASSWORD = "Demo@12345";
const DEMO_INVITE_CODE = "DEMO2026";

// ---------- ছোট helper ----------
// একই seed থেকে সবসময় একই ডেমো ডেটা তৈরির জন্য pseudo-random

function makeRng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = makeRng(2026);
const chance = (p: number) => rand() < p;
const between = (min: number, max: number) =>
  Math.floor(rand() * (max - min + 1)) + min;
function pick<T>(arr: T[]): T {
  return arr[Math.floor(rand() * arr.length)];
}
const round2 = (n: number) => Math.round(n * 100) / 100;
const utcDate = (y: number, m: number, d: number) =>
  new Date(Date.UTC(y, m - 1, d));
const daysInMonth = (y: number, m: number) => new Date(y, m, 0).getDate();

const MARKET_ITEMS = [
  "চাল, ডাল, তেল",
  "মাছ ও সবজি",
  "মুরগি ও ডিম",
  "গরুর মাংস",
  "সবজি ও মসলা",
  "মাছ, আলু, পেঁয়াজ",
  "ডিম, দুধ, রুটি",
  "ইলিশ মাছ ও সবজি",
];

type MemberSeed = {
  name: string;
  email: string;
  phone: string;
  role: MessRole;
  status: MembershipStatus;
};

const DEMO_MEMBERS: MemberSeed[] = [
  {
    name: "Rafi Ahmed",
    email: "rafi@mess.local",
    phone: "01711000001",
    role: MessRole.EDITOR,
    status: MembershipStatus.ACTIVE,
  },
  {
    name: "Tanvir Hossain",
    email: "tanvir@mess.local",
    phone: "01711000002",
    role: MessRole.COMMENTOR,
    status: MembershipStatus.ACTIVE,
  },
  {
    name: "Sakib Khan",
    email: "sakib@mess.local",
    phone: "01711000003",
    role: MessRole.VIEWER,
    status: MembershipStatus.ACTIVE,
  },
  {
    name: "Hasan Mahmud",
    email: "hasan@mess.local",
    phone: "01711000004",
    role: MessRole.VIEWER,
    status: MembershipStatus.ACTIVE,
  },
  {
    name: "Imran Chowdhury",
    email: "imran@mess.local",
    phone: "01711000005",
    role: MessRole.VIEWER,
    status: MembershipStatus.ACTIVE,
  },
  // join request দিয়েছে, এখনও approve হয়নি
  {
    name: "Nayeem Uddin",
    email: "nayeem@mess.local",
    phone: "01711000006",
    role: MessRole.VIEWER,
    status: MembershipStatus.PENDING,
  },
];

async function cleanupDemoMess() {
  const old = await prisma.mess.findUnique({
    where: { inviteCode: DEMO_INVITE_CODE },
  });
  if (!old) return;
  const messId = old.id;
  // foreign key-র ক্রম মেনে মুছতে হয়
  await prisma.memberMonthSummary.deleteMany({ where: { messId } });
  await prisma.meal.deleteMany({ where: { messId } });
  await prisma.deposit.deleteMany({ where: { messId } });
  await prisma.marketEntry.deleteMany({ where: { messId } });
  await prisma.utilityBill.deleteMany({ where: { messId } });
  await prisma.approvalRequest.deleteMany({ where: { messId } });
  await prisma.auditLog.deleteMany({ where: { messId } });
  await prisma.messMonth.deleteMany({ where: { messId } });
  await prisma.membership.deleteMany({ where: { messId } });
  await prisma.payment.deleteMany({ where: { subscription: { messId } } });
  await prisma.subscription.deleteMany({ where: { messId } });
  await prisma.mess.delete({ where: { id: messId } });
}

async function main() {
  console.log("🌱 Seeding শুরু...");

  // ---------- 1. Super Admin ----------
  const adminUser = await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: { globalRole: "SUPER_ADMIN", name: ADMIN_NAME },
    create: {
      name: ADMIN_NAME,
      email: ADMIN_EMAIL,
      phone: "01700000000",
      passwordHash: await hash(ADMIN_PASSWORD, 10),
      globalRole: "SUPER_ADMIN",
    },
  });

  // ---------- 2. পুরোনো ডেমো mess মুছে নতুন তৈরি ----------
  await cleanupDemoMess();

  const mess = await prisma.mess.create({
    data: {
      name: "Demo Mess",
      address: "Chattogram, Bangladesh",
      inviteCode: DEMO_INVITE_CODE,
    },
  });

  await prisma.subscription.create({
    data: {
      messId: mess.id,
      plan: "FREE",
      status: "ACTIVE",
      startsAt: new Date(),
      activatedById: adminUser.id,
      note: "Demo mess — system author free access",
    },
  });

  // ---------- 3. Users + Memberships ----------
  const demoPasswordHash = await hash(DEMO_PASSWORD, 10);

  const adminMembership = await prisma.membership.create({
    data: {
      userId: adminUser.id,
      messId: mess.id,
      role: MessRole.ADMIN,
      status: MembershipStatus.ACTIVE,
      joinedAt: new Date(),
    },
  });

  const memberships: {
    id: string;
    userId: string;
    name: string;
    role: MessRole;
    status: MembershipStatus;
  }[] = [
    {
      id: adminMembership.id,
      userId: adminUser.id,
      name: ADMIN_NAME,
      role: MessRole.ADMIN,
      status: MembershipStatus.ACTIVE,
    },
  ];

  for (const m of DEMO_MEMBERS) {
    const user = await prisma.user.upsert({
      where: { email: m.email },
      update: { name: m.name },
      create: {
        name: m.name,
        email: m.email,
        phone: m.phone,
        passwordHash: demoPasswordHash,
      },
    });
    const ms = await prisma.membership.create({
      data: {
        userId: user.id,
        messId: mess.id,
        role: m.role,
        status: m.status,
        joinedAt: m.status === MembershipStatus.ACTIVE ? new Date() : null,
      },
    });
    memberships.push({
      id: ms.id,
      userId: user.id,
      name: m.name,
      role: m.role,
      status: m.status,
    });
  }

  const active = memberships.filter(
    (m) => m.status === MembershipStatus.ACTIVE,
  );
  const editor = memberships.find((m) => m.role === MessRole.EDITOR)!;
  const memberCount = active.length;

  // ---------- 4. মাস অনুযায়ী ডেটা ----------
  const now = new Date();
  const monthsToCreate: { year: number; month: number; closed: boolean }[] = [];
  for (let offset = 3; offset >= 0; offset--) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    monthsToCreate.push({
      year: d.getFullYear(),
      month: d.getMonth() + 1,
      closed: offset > 0,
    });
  }

  // আগের মাসের balance (carry forward)
  let carry: Record<string, number> = {};
  for (const m of active) carry[m.id] = 0;

  for (const { year, month, closed } of monthsToCreate) {
    const lastDay = closed ? daysInMonth(year, month) : now.getDate();

    const messMonth = await prisma.messMonth.create({
      data: { messId: mess.id, year, month, status: "OPEN" },
    });

    // ---- Meals ----
    const memberMeals: Record<string, number> = {};
    for (const m of active) memberMeals[m.id] = 0;
    const mealRows: any[] = [];

    for (let day = 1; day <= lastDay; day++) {
      for (const m of active) {
        const half = (p: number) => (chance(p) ? (chance(0.15) ? 0.5 : 1) : 0);
        const breakfast = half(0.7);
        const lunch = half(0.9);
        const dinner = half(0.95);
        const guestBreakfast = chance(0.02) ? 1 : 0;
        const guestLunch = chance(0.05) ? 1 : 0;
        const guestDinner = chance(0.05) ? 1 : 0;
        const total =
          breakfast +
          lunch +
          dinner +
          guestBreakfast +
          guestLunch +
          guestDinner;
        if (total === 0) continue; // ঐদিন সব meal off
        memberMeals[m.id] += total;
        mealRows.push({
          messId: mess.id,
          monthId: messMonth.id,
          membershipId: m.id,
          date: utcDate(year, month, day),
          breakfast,
          lunch,
          dinner,
          guestBreakfast,
          guestLunch,
          guestDinner,
          createdById: editor.userId,
        });
      }
    }
    await prisma.meal.createMany({ data: mealRows });

    // ---- Market ----
    let marketTotal = 0;
    const marketRows: any[] = [];
    for (let day = 1; day <= lastDay; day++) {
      const amount = between(60, 180) * 10; // ৬০০ - ১৮০০
      marketTotal += amount;
      marketRows.push({
        messId: mess.id,
        monthId: messMonth.id,
        shopperId: pick(active).id,
        date: utcDate(year, month, day),
        description: pick(MARKET_ITEMS),
        amount,
        createdById: editor.userId,
      });
    }
    await prisma.marketEntry.createMany({ data: marketRows });

    // ---- Utility ----
    const utilities = [
      { title: "Gas", amount: 1050 },
      { title: "Maid (বুয়া)", amount: 3000 },
      { title: "Internet", amount: 1200 },
    ];
    await prisma.utilityBill.createMany({
      data: utilities.map((u) => ({
        messId: mess.id,
        monthId: messMonth.id,
        title: u.title,
        amount: u.amount,
        createdById: adminUser.id,
      })),
    });
    const utilityTotal = utilities.reduce((s, u) => s + u.amount, 0);

    // ---- Deposits ----
    const memberDeposits: Record<string, number> = {};
    const depositRows: any[] = [];
    for (const m of active) {
      memberDeposits[m.id] = 0;
      const firstDay = Math.min(between(2, 6), lastDay);
      const secondDay = between(15, 20);
      const dates = [firstDay];
      if (secondDay <= lastDay) dates.push(secondDay);
      for (const day of dates) {
        const amount = between(28, 38) * 100; // ২৮০০ - ৩৮০০
        memberDeposits[m.id] += amount;
        depositRows.push({
          messId: mess.id,
          monthId: messMonth.id,
          membershipId: m.id,
          date: utcDate(year, month, day),
          amount,
          createdById: editor.userId,
        });
      }
    }
    await prisma.deposit.createMany({ data: depositRows });

    // ---- Month close (শুধু আগের ৩ মাস) ----
    if (closed) {
      const totalMeals = Object.values(memberMeals).reduce((s, v) => s + v, 0);
      const mealRate = round2(marketTotal / totalMeals);
      const utilityShare = round2(utilityTotal / memberCount);
      const nextCarry: Record<string, number> = {};
      const summaryRows: any[] = [];

      for (const m of active) {
        const mealCost = round2(memberMeals[m.id] * mealRate);
        const totalCost = round2(mealCost + utilityShare);
        const balance = round2(carry[m.id] + memberDeposits[m.id] - totalCost);
        nextCarry[m.id] = balance;
        summaryRows.push({
          messId: mess.id,
          monthId: messMonth.id,
          membershipId: m.id,
          totalMeals: memberMeals[m.id],
          mealCost,
          utilityShare,
          totalCost,
          totalDeposit: memberDeposits[m.id],
          carryIn: carry[m.id],
          balance,
        });
      }
      await prisma.memberMonthSummary.createMany({ data: summaryRows });
      await prisma.messMonth.update({
        where: { id: messMonth.id },
        data: {
          status: "CLOSED",
          totalMeals,
          totalCost: marketTotal + utilityTotal,
          mealRate,
          closedAt: utcDate(year, month, lastDay),
          closedById: adminUser.id,
        },
      });
      await prisma.auditLog.create({
        data: {
          messId: mess.id,
          userId: adminUser.id,
          action: "MONTH_CLOSE",
          entityType: "MessMonth",
          entityId: messMonth.id,
          after: { year, month, mealRate, totalMeals },
        },
      });
      carry = nextCarry;
    }
  }

  // ---------- 5. Pending approval (soft delete demo) ----------
  const currentMonth = await prisma.messMonth.findFirst({
    where: { messId: mess.id, status: "OPEN" },
  });
  if (currentMonth) {
    const target = await prisma.meal.findFirst({
      where: { messId: mess.id, monthId: currentMonth.id },
      orderBy: { date: "desc" },
    });
    if (target) {
      await prisma.meal.update({
        where: { id: target.id },
        data: { status: "PENDING_DELETE", deletedById: editor.userId },
      });
      await prisma.approvalRequest.create({
        data: {
          messId: mess.id,
          entityType: "Meal",
          entityId: target.id,
          action: "DELETE",
          reason: "ভুল এন্ট্রি হয়েছে",
          requestedById: editor.userId,
        },
      });
      await prisma.auditLog.create({
        data: {
          messId: mess.id,
          userId: editor.userId,
          action: "DELETE_REQUEST",
          entityType: "Meal",
          entityId: target.id,
          before: { status: "ACTIVE" },
          after: { status: "PENDING_DELETE" },
        },
      });
    }
  }

  await prisma.auditLog.createMany({
    data: [
      {
        messId: mess.id,
        userId: adminUser.id,
        action: "CREATE",
        entityType: "Mess",
        entityId: mess.id,
        after: { name: mess.name },
      },
      {
        messId: mess.id,
        userId: adminUser.id,
        action: "SUBSCRIPTION_CHANGE",
        entityType: "Subscription",
        after: { plan: "FREE", status: "ACTIVE" },
      },
    ],
  });

  // ---------- সারাংশ ----------
  console.log("\n✅ Seed সম্পন্ন!\n");
  console.log("Super Admin লগইন:");
  console.log(`  Email   : ${ADMIN_EMAIL}`);
  console.log(`  Password: ${ADMIN_PASSWORD}`);
  console.log(
    "\nDemo mess (invite code: " +
      DEMO_INVITE_CODE +
      ") — সব ডেমো member-এর password: " +
      DEMO_PASSWORD,
  );
  for (const m of DEMO_MEMBERS) {
    console.log(`  ${m.role.padEnd(9)} ${m.status.padEnd(7)} ${m.email}`);
  }
}

main()
  .catch((e) => {
    console.error("❌ Seed ব্যর্থ:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
