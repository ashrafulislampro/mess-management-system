"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { superAdminContext } from "@/lib/super-admin";
import { normalizeCode } from "@/lib/coupon";
import { addMonths, evaluateSubscription } from "@/lib/subscription";

type Result = { error?: string; message?: string };

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function randomCode(len = 8) {
  let c = "";
  for (let i = 0; i < len; i++) c += ALPHABET[randomInt(ALPHABET.length)];
  return c;
}

export async function createCouponAction(input: {
  code?: string;
  freeMonths: number;
  maxUses?: number;
  expiresOn?: string; // YYYY-MM-DD
  note?: string;
}): Promise<Result> {
  const ctx = await superAdminContext();
  if ("error" in ctx) return { error: ctx.error };

  const freeMonths = Number(input.freeMonths);
  if (!Number.isInteger(freeMonths) || freeMonths < 1 || freeMonths > 36) return { error: "ফ্রি মাস ১ থেকে ৩৬-এর মধ্যে হতে হবে" };

  let maxUses: number | null = null;
  if (input.maxUses !== undefined && input.maxUses !== null && String(input.maxUses) !== "") {
    maxUses = Number(input.maxUses);
    if (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 100000) return { error: "সর্বোচ্চ ব্যবহার ১ বা তার বেশি পূর্ণ সংখ্যা হতে হবে" };
  }

  let expiresAt: Date | null = null;
  if (input.expiresOn) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.expiresOn)) return { error: "মেয়াদের তারিখ সঠিক নয়" };
    expiresAt = new Date(`${input.expiresOn}T23:59:59+06:00`); // বাংলাদেশ সময়ের দিনের শেষ
    if (Number.isNaN(expiresAt.getTime())) return { error: "মেয়াদের তারিখ সঠিক নয়" };
    if (expiresAt.getTime() <= Date.now()) return { error: "মেয়াদের তারিখ ভবিষ্যতের হতে হবে" };
  }

  let code = normalizeCode(input.code ?? "");
  if (code) {
    if (!/^[A-Z0-9_-]{4,24}$/.test(code)) return { error: "Code ৪–২৪ অক্ষরের হতে হবে (ইংরেজি বড় হাতের অক্ষর, সংখ্যা, - বা _)" };
  } else {
    code = randomCode();
  }

  if (await prisma.coupon.findUnique({ where: { code } })) return { error: "এই code আগেই আছে, অন্য code দিন" };

  const note = (input.note ?? "").trim().slice(0, 200) || null;
  await prisma.coupon.create({
    data: { code, freeMonths, maxUses, expiresAt, note, createdById: ctx.session.user.id },
  });

  revalidatePath("/admin/coupons");
  return { message: `Coupon তৈরি হয়েছে: ${code}` };
}

export async function toggleCouponAction(couponId: string, isActive: boolean): Promise<Result> {
  const ctx = await superAdminContext();
  if ("error" in ctx) return { error: ctx.error };

  const res = await prisma.coupon.updateMany({ where: { id: couponId }, data: { isActive } });
  if (res.count === 0) return { error: "Coupon পাওয়া যায়নি" };
  revalidatePath("/admin/coupons");
  return {};
}

// কোনো mess-এর subscription হাতে সক্রিয় বা বাড়ানো (যেমন অফলাইনে টাকা পাওয়ার পর)
export async function extendSubscriptionAction(
  messId: string,
  months: number,
  plan: "FREE" | "MONTHLY" | "YEARLY"
): Promise<Result> {
  const ctx = await superAdminContext();
  if ("error" in ctx) return { error: ctx.error };
  if (!Number.isInteger(months) || months < 1 || months > 36) return { error: "মাসের সংখ্যা ১ থেকে ৩৬-এর মধ্যে হতে হবে" };
  if (!["FREE", "MONTHLY", "YEARLY"].includes(plan)) return { error: "প্ল্যান সঠিক নয়" };

  const mess = await prisma.mess.findUnique({ where: { id: messId } });
  if (!mess) return { error: "Mess পাওয়া যায়নি" };

  const existing = await prisma.subscription.findUnique({ where: { messId } });
  const state = evaluateSubscription(existing);
  if (state.state === "ACTIVE" && state.endsAt === null) return { error: "এই mess-এর subscription আগে থেকেই সীমাহীন" };

  const now = new Date();
  const base = state.state === "ACTIVE" && state.endsAt ? state.endsAt : now;
  const endsAt = addMonths(base, months);
  const note = `Super Admin: ${months} মাস (${plan})`;

  await prisma.$transaction(async (tx) => {
    if (existing) {
      await tx.subscription.update({
        where: { messId },
        data: {
          status: "ACTIVE",
          plan,
          endsAt,
          startsAt: state.state === "ACTIVE" ? existing.startsAt : now,
          activatedById: ctx.session.user.id,
          note,
        },
      });
    } else {
      await tx.subscription.create({
        data: { messId, plan, status: "ACTIVE", startsAt: now, endsAt, activatedById: ctx.session.user.id, note },
      });
    }
    await writeAudit(tx, {
      messId,
      userId: ctx.session.user.id,
      action: "SUBSCRIPTION_CHANGE",
      entityType: "Subscription",
      before: { status: state.state },
      after: { status: "ACTIVE", plan, months },
    });
  });

  revalidatePath("/admin/messes");
  revalidatePath("/", "layout");
  return {};
}

export async function deactivateSubscriptionAction(messId: string): Promise<Result> {
  const ctx = await superAdminContext();
  if ("error" in ctx) return { error: ctx.error };

  const existing = await prisma.subscription.findUnique({ where: { messId } });
  if (!existing) return { error: "এই mess-এর কোনো subscription নেই" };

  await prisma.$transaction(async (tx) => {
    await tx.subscription.update({
      where: { messId },
      data: { status: "INACTIVE", endsAt: new Date(), activatedById: ctx.session.user.id, note: "Super Admin নিষ্ক্রিয় করেছেন" },
    });
    await writeAudit(tx, {
      messId,
      userId: ctx.session.user.id,
      action: "SUBSCRIPTION_CHANGE",
      entityType: "Subscription",
      before: { status: existing.status },
      after: { status: "INACTIVE" },
    });
  });

  revalidatePath("/admin/messes");
  revalidatePath("/", "layout");
  return {};
}
