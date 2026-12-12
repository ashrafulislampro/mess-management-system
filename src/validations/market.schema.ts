import { z } from "zod";

export const marketInputSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "তারিখ সঠিক নয়"),
  shopperId: z.string().optional(),
  description: z.string().trim().max(200, "বিবরণ ২০০ অক্ষরের বেশি হবে না").optional(),
  amount: z
    .number({ message: "সঠিক পরিমাণ লিখুন" })
    .positive("পরিমাণ ০-এর বেশি হতে হবে")
    .max(1_000_000, "পরিমাণ ১০,০০,০০০ টাকার বেশি হতে পারে না"),
});

export const utilityInputSchema = z.object({
  year: z.number().int().min(2000).max(2100).optional(),
  month: z.number().int().min(1).max(12).optional(),
  title: z.string().trim().min(2, "বিলের নাম কমপক্ষে ২ অক্ষরের হতে হবে").max(60, "নাম ৬০ অক্ষরের বেশি হবে না"),
  amount: z
    .number({ message: "সঠিক পরিমাণ লিখুন" })
    .positive("পরিমাণ ০-এর বেশি হতে হবে")
    .max(1_000_000, "পরিমাণ ১০,০০,০০০ টাকার বেশি হতে পারে না"),
  note: z.string().trim().max(200, "নোট ২০০ অক্ষরের বেশি হবে না").optional(),
});
