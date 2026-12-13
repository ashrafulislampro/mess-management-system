import type { Subscription, SubscriptionPlan } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type SubState = {
  state: "NONE" | "ACTIVE" | "EXPIRED" | "INACTIVE";
  plan: SubscriptionPlan | null;
  endsAt: Date | null;
  daysLeft: number | null; // endsAt না থাকলে (সীমাহীন) null
  sub: Subscription | null;
};

const DAY = 24 * 60 * 60 * 1000;

export function evaluateSubscription(sub: Subscription | null, now = new Date()): SubState {
  if (!sub) return { state: "NONE", plan: null, endsAt: null, daysLeft: null, sub: null };
  const base = { plan: sub.plan, endsAt: sub.endsAt, sub };
  if (sub.status === "INACTIVE") return { state: "INACTIVE", daysLeft: null, ...base };
  if (sub.endsAt && sub.endsAt.getTime() <= now.getTime()) return { state: "EXPIRED", daysLeft: 0, ...base };
  return {
    state: "ACTIVE",
    daysLeft: sub.endsAt ? Math.ceil((sub.endsAt.getTime() - now.getTime()) / DAY) : null,
    ...base,
  };
}

export async function getSubscriptionState(messId: string) {
  const sub = await prisma.subscription.findUnique({ where: { messId } });
  return evaluateSubscription(sub);
}

// সচল subscription না থাকলে এন্ট্রি বদলানো আটকে যায়। কারণ ফেরত দেয়, ঠিক থাকলে null।
export async function subscriptionBlock(messId: string): Promise<string | null> {
  const s = await getSubscriptionState(messId);
  if (s.state === "ACTIVE") return null;
  const tail = " Admin subscription নবায়ন করলে আবার এন্ট্রি দেওয়া যাবে।";
  if (s.state === "NONE") return "এই mess-এর কোনো subscription নেই।" + tail;
  if (s.state === "INACTIVE") return "এই mess-এর subscription নিষ্ক্রিয়।" + tail;
  return "এই mess-এর subscription-এর মেয়াদ শেষ হয়েছে।" + tail;
}

// মাস যোগ (মাসের শেষ দিন সামলে: ৩১ জানুয়ারি + ১ মাস = ২৮/২৯ ফেব্রুয়ারি)
export function addMonths(date: Date, n: number) {
  const d = new Date(date);
  const day = d.getDate();
  d.setMonth(d.getMonth() + n);
  if (d.getDate() < day) d.setDate(0);
  return d;
}
