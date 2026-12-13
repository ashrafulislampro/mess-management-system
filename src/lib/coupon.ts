import type { Prisma } from "@prisma/client";

export class CouponError extends Error {}

export const normalizeCode = (v: string) => v.trim().toUpperCase().replace(/\s+/g, "");

// coupon যাচাই করে ব্যবহার গণনা বাড়ায় এবং user-এর ব্যবহার লিখে রাখে। ব্যর্থ হলে CouponError ছোঁড়ে।
export async function redeemCoupon(
  tx: Prisma.TransactionClient,
  args: { code: string; userId: string; messId: string | null }
) {
  const code = normalizeCode(args.code);
  if (!code) throw new CouponError("Coupon code লিখুন");

  const coupon = await tx.coupon.findUnique({ where: { code } });
  if (!coupon || !coupon.isActive) throw new CouponError("এই coupon code সঠিক নয় বা সচল নেই");
  if (coupon.expiresAt && coupon.expiresAt.getTime() <= Date.now()) throw new CouponError("এই coupon-এর মেয়াদ শেষ হয়ে গেছে");

  const used = await tx.couponRedemption.findUnique({
    where: { couponId_userId: { couponId: coupon.id, userId: args.userId } },
  });
  if (used) throw new CouponError("আপনি এই coupon আগেই ব্যবহার করেছেন");

  // একসাথে অনেকে ব্যবহার করলেও সীমা পার হবে না: শর্তসহ বৃদ্ধি
  const bumped = await tx.coupon.updateMany({
    where: { id: coupon.id, ...(coupon.maxUses !== null ? { usedCount: { lt: coupon.maxUses } } : {}) },
    data: { usedCount: { increment: 1 } },
  });
  if (bumped.count === 0) throw new CouponError("এই coupon-এর ব্যবহারের সীমা শেষ হয়ে গেছে");

  await tx.couponRedemption.create({
    data: { couponId: coupon.id, userId: args.userId, messId: args.messId },
  });

  return { couponId: coupon.id, code: coupon.code, freeMonths: coupon.freeMonths };
}
