import { z } from "zod";

const mealCount = z
  .number()
  .min(0, "মিল ঋণাত্মক হতে পারে না")
  .max(10, "মিল ১০-এর বেশি হতে পারে না")
  .refine((v) => Number.isInteger(v * 2), "মিল ০.৫-এর গুণিতক হতে হবে");

export const mealRowSchema = z.object({
  membershipId: z.string().min(1),
  breakfast: mealCount,
  lunch: mealCount,
  dinner: mealCount,
  guestBreakfast: mealCount,
  guestLunch: mealCount,
  guestDinner: mealCount,
});

export const saveDaySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  rows: z.array(mealRowSchema).max(200),
});
