"use server";

import { hash } from "bcryptjs";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { registerSchema } from "@/validations/auth.schema";

export type RegisterState = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  values?: { name: string; email: string; phone: string };
};

export async function registerAction(
  _prev: RegisterState,
  formData: FormData
): Promise<RegisterState> {
  const raw = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  };
  const values = { name: raw.name, email: raw.email, phone: raw.phone };

  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      (fieldErrors[key] ??= []).push(issue.message);
    }
    return { fieldErrors, values };
  }

  const { name, password } = parsed.data;
  const email = parsed.data.email.toLowerCase();
  const phone = parsed.data.phone || null;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return { error: "এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে", values };
  }

  try {
    await prisma.user.create({
      data: { name, email, phone, passwordHash: await hash(password, 10) },
    });
  } catch {
    return { error: "অ্যাকাউন্ট তৈরি করা যায়নি, আবার চেষ্টা করুন", values };
  }

  // redirect() try/catch-এর বাইরে রাখতে হয়
  redirect("/login?registered=1");
}
