import { z } from "zod";

export const depositInputSchema = z.object({
  membershipId: z.string().min(1).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "তারিখ সঠিক নয়"),
  amount: z
    .number({ message: "সঠিক পরিমাণ লিখুন" })
    .positive("পরিমাণ ০-এর বেশি হতে হবে")
    .max(1_000_000, "পরিমাণ ১০,০০,০০০ টাকার বেশি হতে পারে না"),
  note: z.string().trim().max(200, "নোট ২০০ অক্ষরের বেশি হবে না").optional(),
});
