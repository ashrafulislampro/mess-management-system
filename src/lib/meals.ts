export type MealValues = {
  breakfast: number;
  lunch: number;
  dinner: number;
  guestBreakfast: number;
  guestLunch: number;
  guestDinner: number;
};

export const MEAL_KEYS = [
  "breakfast",
  "lunch",
  "dinner",
  "guestBreakfast",
  "guestLunch",
  "guestDinner",
] as const;

// হিসাবে যে status-এর meal গোনা হবে।
// PENDING_DELETE অনুমোদন না হওয়া পর্যন্ত রেকর্ড বহাল থাকে, তাই গোনা হয়।
export const COUNTED_STATUSES = ["ACTIVE", "PENDING_DELETE"] as const;

export const OWN_OPTIONS = [0, 0.5, 1, 1.5, 2, 2.5, 3];
export const GUEST_OPTIONS = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

export const mealTotal = (v: MealValues) => MEAL_KEYS.reduce((s, k) => s + v[k], 0);
export const guestTotal = (v: MealValues) => v.guestBreakfast + v.guestLunch + v.guestDinner;

// Prisma Decimal -> number
export function toMealValues(row: Record<(typeof MEAL_KEYS)[number], unknown>): MealValues {
  return {
    breakfast: Number(row.breakfast),
    lunch: Number(row.lunch),
    dinner: Number(row.dinner),
    guestBreakfast: Number(row.guestBreakfast),
    guestLunch: Number(row.guestLunch),
    guestDinner: Number(row.guestDinner),
  };
}

export const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
