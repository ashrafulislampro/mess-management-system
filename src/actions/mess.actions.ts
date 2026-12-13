"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { uniqueInviteCode } from "@/lib/invite-code";
import { ACTIVE_MESS_COOKIE, getAdminMembership, requireSession } from "@/lib/tenant";
import { createMessSchema } from "@/validations/mess.schema";
import { CouponError, normalizeCode, redeemCoupon } from "@/lib/coupon";
import { addMonths } from "@/lib/subscription";

export type MessFormState = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  values?: Record<string, string>;
};

async function setActiveCookie(messId: string) {
  (await cookies()).set(ACTIVE_MESS_COOKIE, messId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

const PAYMENT_SOON =
  "অনলাইন পেমেন্ট (SSLCommerz) এখনও চালু হয়নি। এখন Super Admin-এর দেওয়া coupon code দিয়ে ৩ মাস ফ্রি subscription নিয়ে mess তৈরি করতে পারেন।";

export async function createMessAction(
  _prev: MessFormState,
  formData: FormData
): Promise<MessFormState> {
  const session = await requireSession();
  const raw = {
    name: String(formData.get("name") ?? ""),
    address: String(formData.get("address") ?? ""),
    plan: String(formData.get("plan") ?? "COUPON"),
    couponCode: String(formData.get("couponCode") ?? ""),
  };

  const parsed = createMessSchema.safeParse({ name: raw.name, address: raw.address });
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      (fieldErrors[key] ??= []).push(issue.message);
    }
    return { fieldErrors, values: raw };
  }

  // mess তৈরির শর্ত: সচল subscription। এখন শুধু coupon-এর পথ চালু; Super Admin বিনামূল্যে পারেন।
  const isSuper = session.user.globalRole === "SUPER_ADMIN";
  const code = normalizeCode(raw.couponCode);
  if (!isSuper) {
    if (raw.plan === "MONTHLY" || raw.plan === "YEARLY") return { error: PAYMENT_SOON, values: raw };
    if (!code) return { fieldErrors: { couponCode: ["Coupon code দিন"] }, values: raw };
  }

  const { name } = parsed.data;
  const address = parsed.data.address || null;
  const inviteCode = await uniqueInviteCode();
  const now = new Date();

  let messId: string;
  try {
    const mess = await prisma.$transaction(async (tx) => {
      const created = await tx.mess.create({ data: { name, address, inviteCode } });
      await tx.membership.create({
        data: { userId: session.user.id, messId: created.id, role: "ADMIN", status: "ACTIVE", joinedAt: now },
      });
      // প্রথম মাস OPEN অবস্থায় তৈরি, যেন sheet-এ এন্ট্রি দেওয়া যায়
      await tx.messMonth.create({
        data: { messId: created.id, year: now.getFullYear(), month: now.getMonth() + 1 },
      });

      let endsAt: Date | null = null;
      let subNote = "Super Admin: সীমাহীন ফ্রি";
      if (code) {
        const c = await redeemCoupon(tx, { code, userId: session.user.id, messId: created.id });
        endsAt = addMonths(now, c.freeMonths);
        subNote = `Coupon ${c.code} (${c.freeMonths} মাস ফ্রি)`;
      }
      await tx.subscription.create({
        data: { messId: created.id, plan: "FREE", status: "ACTIVE", startsAt: now, endsAt, note: subNote },
      });

      await writeAudit(tx, {
        messId: created.id,
        userId: session.user.id,
        action: "CREATE",
        entityType: "Mess",
        entityId: created.id,
        after: { name },
      });
      await writeAudit(tx, {
        messId: created.id,
        userId: session.user.id,
        action: "SUBSCRIPTION_CHANGE",
        entityType: "Subscription",
        after: { plan: "FREE", status: "ACTIVE", note: subNote },
      });
      return created;
    });
    messId = mess.id;
  } catch (e) {
    if (e instanceof CouponError) return { fieldErrors: { couponCode: [e.message] }, values: raw };
    return { error: "Mess তৈরি করা যায়নি, আবার চেষ্টা করুন", values: raw };
  }

  await setActiveCookie(messId);
  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function joinMessAction(
  _prev: MessFormState,
  formData: FormData
): Promise<MessFormState> {
  const session = await requireSession();
  const code = String(formData.get("inviteCode") ?? "").trim().toUpperCase();
  const values = { inviteCode: code };

  if (code.length < 4) {
    return { error: "সঠিক invite code লিখুন", values };
  }

  const mess = await prisma.mess.findUnique({ where: { inviteCode: code } });
  if (!mess || !mess.isActive) {
    return { error: "এই invite code দিয়ে কোনো mess পাওয়া যায়নি", values };
  }

  const existing = await prisma.membership.findUnique({
    where: { userId_messId: { userId: session.user.id, messId: mess.id } },
  });
  if (existing?.status === "ACTIVE") {
    return { error: "আপনি আগেই এই mess-এ যুক্ত আছেন", values };
  }
  if (existing?.status === "PENDING") {
    return { error: "অনুরোধ আগেই পাঠানো হয়েছে। Admin-এর অনুমোদনের অপেক্ষা করুন", values };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const membership = await tx.membership.upsert({
        where: { userId_messId: { userId: session.user.id, messId: mess.id } },
        update: { status: "PENDING", role: "VIEWER", joinedAt: null },
        create: { userId: session.user.id, messId: mess.id, role: "VIEWER", status: "PENDING" },
      });
      await writeAudit(tx, {
        messId: mess.id,
        userId: session.user.id,
        action: "CREATE",
        entityType: "Membership",
        entityId: membership.id,
        after: { status: "PENDING" },
      });
    });
  } catch {
    return { error: "অনুরোধ পাঠানো যায়নি, আবার চেষ্টা করুন", values };
  }

  revalidatePath("/", "layout");
  redirect("/dashboard");
}

// একাধিক mess থাকলে কোনটা চালু থাকবে
export async function setActiveMessAction(formData: FormData): Promise<void> {
  const session = await requireSession();
  const messId = String(formData.get("messId") ?? "");

  const m = await prisma.membership.findUnique({
    where: { userId_messId: { userId: session.user.id, messId } },
  });
  if (!m || m.status !== "ACTIVE") return;

  await setActiveCookie(messId);
  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function regenerateInviteCodeAction(
  messId: string
): Promise<{ error?: string; code?: string }> {
  const session = await requireSession();
  const admin = await getAdminMembership(session.user.id, messId);
  if (!admin) return { error: "শুধু Admin invite code বদলাতে পারবেন" };

  const code = await uniqueInviteCode();
  await prisma.$transaction(async (tx) => {
    await tx.mess.update({ where: { id: messId }, data: { inviteCode: code } });
    await writeAudit(tx, {
      messId,
      userId: session.user.id,
      action: "UPDATE",
      entityType: "Mess",
      entityId: messId,
      after: { inviteCode: "regenerated" },
    });
  });

  revalidatePath("/members");
  revalidatePath("/dashboard");
  return { code };
}
