import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import AuthShell from "@/components/forms/AuthShell";
import RegisterForm from "@/components/forms/RegisterForm";

export const metadata = { title: "Register" };

async function RedirectIfSignedIn() {
  await connection();
  const session = await getServerSession(authOptions);
  if (session) redirect("/dashboard");
  return null;
}

export default function RegisterPage() {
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
      <Suspense fallback={null}>
        <RedirectIfSignedIn />
      </Suspense>
      <RegisterForm />
    </AuthShell>
  );
}
