import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import AuthShell from "@/components/forms/AuthShell";
import RegisterForm from "@/components/forms/RegisterForm";

export const metadata = { title: "Register" };

export default async function RegisterPage() {
  const session = await getServerSession(authOptions);
  if (session) redirect("/dashboard");

  return (
    <AuthShell
      title="Create account"
      subtitle="নতুন অ্যাকাউন্ট খুলুন। পরে mess তৈরি করুন বা invite code দিয়ে যোগ দিন।"
      footer={
        <>
          আগেই অ্যাকাউন্ট আছে?{" "}
          <Link href="/login" className="font-semibold text-emerald-700 hover:underline">
            Login করুন
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthShell>
  );
}
