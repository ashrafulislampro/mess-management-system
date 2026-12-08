import Link from "next/link";
import { siteConfig } from "@/lib/site-config";

export default function Hero({ isLoggedIn }: { isLoggedIn: boolean }) {
  return (
    <section className="bg-gradient-to-b from-emerald-50 to-white">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
        <div>
          <span className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
            Mess Management System
          </span>
          <h1 className="mt-4 text-4xl font-bold leading-tight text-slate-900 sm:text-5xl">
            {siteConfig.tagline}
          </h1>
          <p className="mt-4 max-w-xl text-lg text-slate-600">{siteConfig.description}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            {isLoggedIn ? (
              <Link href="/dashboard" className="rounded-lg bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-700">
                Go to Dashboard
              </Link>
            ) : (
              <>
                <Link href="/register" className="rounded-lg bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-700">
                  Get Started
                </Link>
                <Link href="/login" className="rounded-lg border border-slate-300 px-6 py-3 font-semibold text-slate-700 hover:bg-slate-50">
                  Login
                </Link>
              </>
            )}
          </div>
        </div>

        {/* ডেমো কার্ড (শুধু উদাহরণ, আসল ডেটা নয়) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-lg">
          <div className="flex items-center justify-between">
            <p className="font-semibold">এই মাসের সারাংশ</p>
            <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-500">Demo</span>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-emerald-50 p-3">
              <p className="text-xs text-slate-500">Meal rate</p>
              <p className="mt-1 text-lg font-bold text-emerald-700">৳82.50</p>
            </div>
            <div className="rounded-xl bg-sky-50 p-3">
              <p className="text-xs text-slate-500">Total deposit</p>
              <p className="mt-1 text-lg font-bold text-sky-700">৳38,400</p>
            </div>
            <div className="rounded-xl bg-amber-50 p-3">
              <p className="text-xs text-slate-500">Miss balance</p>
              <p className="mt-1 text-lg font-bold text-amber-700">৳4,120</p>
            </div>
          </div>
          <div className="mt-5">
            <p className="text-xs text-slate-500">গত ৪ মাসের meal rate</p>
            <div className="mt-2 flex h-24 items-end gap-3">
              {[62, 74, 68, 88].map((h, i) => (
                <div key={i} className="flex-1 rounded-t-md bg-emerald-500/80" style={{ height: `${h}%` }} />
              ))}
            </div>
          </div>
          <div className="mt-5 divide-y divide-slate-100 text-sm">
            {[
              ["Rafi", "৳1,250"],
              ["Sakib", "৳830"],
              ["Hasan", "৳410"],
            ].map(([n, v]) => (
              <div key={n} className="flex justify-between py-2">
                <span>{n}</span>
                <span className="font-medium text-red-600">বাকি {v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
