import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("সঠিক ইমেইল দিন"),
  password: z.string().min(1, "পাসওয়ার্ড দিন"),
});

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "নাম কমপক্ষে ২ অক্ষরের হতে হবে").max(60),
    email: z.string().trim().email("সঠিক ইমেইল দিন"),
    phone: z
      .string()
      .trim()
      .regex(/^(?:\+?88)?01[3-9]\d{8}$/, "সঠিক বাংলাদেশি মোবাইল নম্বর দিন")
      .optional()
      .or(z.literal("")),
    password: z.string().min(8, "পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে").max(72),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "পাসওয়ার্ড দুটি মেলেনি",
    path: ["confirmPassword"],
  });

export type RegisterInput = z.infer<typeof registerSchema>;
