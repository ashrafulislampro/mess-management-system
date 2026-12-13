"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { getAdminMembership, loadActiveMembership, requireSession } from "@/lib/tenant";
import { CouponError, redeemCoupon } from "@/lib/coupon";
import { addMonths, evaluateSubscription } from "@/lib/subscription";

type Result = { error?: string; message?: string };

// mess-এর Admin coupon দিয়ে subscription বাড়ায় (সচল থাকলে শেষ তারিখ থেকে, নইলে আজ থেকে)
export async function redeemCouponAction(code: string): Promise<Result> {
  const session = await requireSession();
  const membership = await loadActiveMembership(session.user.id);
  if (!membership) return { error: "কোনো সক্রিয় mess নেই" };
  const admin = await getAdminMembership(session.user.id, membership.messId);
  if (!admin) return { error: "Subscription নবায়নের অনুমতি শুধু Admin-এর" };
  const messId = membership.messId;

  try {
    const message = await prisma.$transaction(async (tx) => {
      const existing = await tx.subscription.findUnique({ where: { messId } });
      const state = evaluateSubscription(existing);
      if (state.state === "ACTIVE" && state.endsAt === null) {
        throw new CouponError("এই mess-এর subscription আগে থেকেই সীমাহীন, coupon লাগবে না");
      }

      const c = await redeemCoupon(tx, { code, userId: session.user.id, messId });
      const now = new Date();
      const base = state.state === "ACTIVE" && state.endsAt ? state.endsAt : now;
      const endsAt = addMonths(base, c.freeMonths);
      const note = `Coupon ${c.code} (${c.freeMonths} মাস ফ্রি)`;

      if (existing) {
        await tx.subscription.update({
          where: { messId },
          data: {
            status: "ACTIVE",
            endsAt,
            startsAt: state.state === "ACTIVE" ? existing.startsAt : now,
            plan: existing.plan === "MONTHLY" || existing.plan === "YEARLY" ? existing.plan : "FREE",
            note,
          },
        });
      } else {
        await tx.subscription.create({
          data: { messId, plan: "FREE", status: "ACTIVE", startsAt: now, endsAt, note },
        });
      }

      await writeAudit(tx, {
        messId,
        userId: session.user.id,
        action: "SUBSCRIPTION_CHANGE",
        entityType: "Subscription",
        before: { status: state.state },
        after: { status: "ACTIVE", note },
      });
      return `${c.freeMonths} মাস যোগ হয়েছে। নতুন মেয়াদ ${endsAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} পর্যন্ত।`;
    });

    revalidatePath("/", "layout");
    return { message };
  } catch (e) {
    if (e instanceof CouponError) return { error: e.message };
    return { error: "Coupon ব্যবহার করা যায়নি, আবার চেষ্টা করুন" };
  }
}
