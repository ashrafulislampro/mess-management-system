"use client";

import Link from "next/link";

// (app)-এর যেকোনো পেজে অপ্রত্যাশিত এরর হলে পুরো সাইট কালো না হয়ে এই পেজ দেখাবে
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-red-200 bg-white p-6">
      <h1 className="text-lg font-bold text-red-700">কিছু একটা সমস্যা হয়েছে</h1>
      <p className="mt-2 text-sm text-slate-600">
        পেজটি লোড করা যায়নি। নিচের বার্তাটি (বা টার্মিনালের এরর) আমাকে পাঠালে কারণ খুঁজে বের করা যাবে।
      </p>
      {error.message && (
        <pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
          {error.message}
          {error.digest ? `\n\ndigest: ${error.digest}` : ""}
        </pre>
      )}
      <div className="mt-4 flex gap-2">
        <button
          onClick={reset}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          আবার চেষ্টা করুন
        </button>
        <Link
          href="/dashboard"
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Dashboard
        </Link>
      </div>
    </div>
  );
}
