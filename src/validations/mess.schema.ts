import { z } from "zod";

export const createMessSchema = z.object({
  name: z.string().trim().min(3, "Mess-এর নাম কমপক্ষে ৩ অক্ষরের হতে হবে").max(60, "নাম ৬০ অক্ষরের বেশি হবে না"),
  address: z.string().trim().max(120, "ঠিকানা ১২০ অক্ষরের বেশি হবে না").optional(),
});
