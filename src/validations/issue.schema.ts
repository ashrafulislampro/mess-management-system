import { z } from "zod";

export const createIssueSchema = z.object({
  type: z.enum(["MEAL", "DEPOSIT", "MEMBER", "OTHER"]),
  targetMembershipId: z.string().min(1).optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "তারিখ সঠিক নয়")
    .optional(),
  claimedMeals: z
    .number({ message: "মিলের সংখ্যা সঠিক নয়" })
    .min(0, "মিল ঋণাত্মক হতে পারে না")
    .max(30, "মিল ৩০-এর বেশি হতে পারে না")
    .refine((v) => Number.isInteger(v * 2), "মিল ০.৫-এর গুণিতক হতে হবে")
    .optional(),
  claimedAmount: z
    .number({ message: "পরিমাণ সঠিক নয়" })
    .positive("পরিমাণ ০-এর বেশি হতে হবে")
    .max(1_000_000, "পরিমাণ অনেক বেশি")
    .optional(),
  description: z.string().trim().max(1000, "বিবরণ ১০০০ অক্ষরের বেশি হবে না").optional(),
});

export const commentSchema = z.object({
  body: z.string().trim().min(1, "মন্তব্য লিখুন").max(1000, "মন্তব্য ১০০০ অক্ষরের বেশি হবে না"),
});
