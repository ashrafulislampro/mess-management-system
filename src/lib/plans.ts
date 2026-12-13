// দাম ও মেয়াদ এক জায়গায়, বদলাতে হলে শুধু এখানে বদলাতে হবে
export const PLANS = {
  MONTHLY: { key: "MONTHLY", label: "Monthly", price: 50, months: 1, per: "মাস", note: "প্রতি মাসে নবায়ন" },
  YEARLY: { key: "YEARLY", label: "Yearly", price: 400, months: 12, per: "বছর", note: "বছরে একবার, সাশ্রয়ী" },
} as const;

export const COUPON_DEFAULT_MONTHS = 3;

// বছরে মাসিকের চেয়ে কত টাকা সাশ্রয়
export const YEARLY_SAVING = PLANS.MONTHLY.price * 12 - PLANS.YEARLY.price;

export const PLAN_FEATURES = [
  "সব সদস্যের জন্য সীমাহীন এন্ট্রি",
  "Meal, Balance, Market ও Utility sheet",
  "Month closing ও carry forward",
  "Role-based access ও পরিবর্তনের ইতিহাস",
  "Issue ও approval ব্যবস্থা",
];

// পেমেন্ট গেটওয়ে SSLCommerz-এর মাধ্যমে (এখনও ডেমো)
export const PAYMENT_METHODS = [
  { name: "bKash", cls: "bg-pink-100 text-pink-700" },
  { name: "Nagad", cls: "bg-orange-100 text-orange-700" },
  { name: "Rocket", cls: "bg-purple-100 text-purple-700" },
  { name: "Visa / Mastercard", cls: "bg-sky-100 text-sky-700" },
  { name: "Internet Banking", cls: "bg-emerald-100 text-emerald-700" },
];
