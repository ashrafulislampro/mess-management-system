import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import AuthShell from "@/components/forms/AuthShell";
import LoginForm from "@/components/forms/LoginForm";

export const metadata = { title: "Login" };

// লগইন করা থাকলে Dashboard-এ পাঠায়
async function RedirectIfSignedIn() {
  await connection();
  const session = await getServerSession(authOptions);
  if (session) redirect("/dashboard");
  return null;
}

export default function LoginPage() {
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
        <RedirectIfSignedIn />
      </Suspense>
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
