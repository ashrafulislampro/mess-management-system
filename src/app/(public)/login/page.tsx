import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import AuthShell from "@/components/forms/AuthShell";
import LoginForm from "@/components/forms/LoginForm";

export const metadata = { title: "Login" };

export default async function LoginPage() {
  const session = await getServerSession(authOptions);
  if (session) redirect("/dashboard");

  return (
    <AuthShell
      title="Login"
      subtitle="আপনার অ্যাকাউন্টে প্রবেশ করুন"
      footer={
        <>
          অ্যাকাউন্ট নেই?{" "}
          <Link href="/register" className="font-semibold text-emerald-700 hover:underline">
            Register করুন
          </Link>
        </>
      }
    >
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
