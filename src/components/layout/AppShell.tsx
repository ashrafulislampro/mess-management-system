"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signOut } from "next-auth/react";
import NavIcon, { type IconName } from "./NavIcon";

export type NavItem = {
  href: string;
  label: string;
  icon: IconName;
  badge?: number;
};

export default function AppShell({
  items,
  brand,
  userName,
  messName,
  role,
  banner,
  children,
}: {
  items: NavItem[];
  brand: string;
  userName: string;
  messName: string | null;
  role: string | null;
  banner?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // সবচেয়ে লম্বা মিলে যাওয়া href-ই active (যেমন /issues/abc → Issues)
  const active =
    [...items]
      .sort((a, b) => b.href.length - a.href.length)
      .find((i) => pathname === i.href || pathname.startsWith(`${i.href}/`)) ?? null;

  const initial = (userName.trim()[0] ?? "?").toUpperCase();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 print:bg-white">
      {/* মোবাইলে মেনু খুললে পেছনের ধূসর আবরণ */}
      {open && <div className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden" onClick={() => setOpen(false)} />}

      {/* Sidebar: বড় পর্দায় সবসময় স্থির, মোবাইলে ডানে-বামে সরে */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:translate-x-0 print:hidden ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-100 px-4">
          <Link href="/dashboard" onClick={() => setOpen(false)} className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-lg font-bold text-white">M</span>
            <span className="text-lg font-bold">{brand}</span>
          </Link>
          <button onClick={() => setOpen(false)} aria-label="Close menu" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden">
            <NavIcon name="close" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {items.map((item) => {
            const isActive = active?.href === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive ? "bg-emerald-600 text-white shadow-sm" : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-800"
                }`}
              >
                <NavIcon name={item.icon} className="h-[18px] w-[18px] shrink-0" />
                <span className="flex-1">{item.label}</span>
                {item.badge ? (
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${isActive ? "bg-white/25 text-white" : "bg-amber-100 text-amber-800"}`}>
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-slate-100 p-3">
          <div className="flex items-center gap-3 px-1 pb-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800">{initial}</span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{userName}</p>
              {role && <p className="text-xs text-slate-500">{role}</p>}
            </div>
          </div>
          <button
            onClick={() => signOut({ callbackUrl: "/" })}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <NavIcon name="logout" className="h-4 w-4" />
            Logout
          </button>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col lg:pl-64 print:pl-0">
        {/* Top navbar: স্ক্রল করলেও ওপরে স্থির */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur print:hidden">
          <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button onClick={() => setOpen(true)} aria-label="Open menu" className="rounded-lg border border-slate-300 p-2 text-slate-700 lg:hidden">
                <NavIcon name="menu" className="h-5 w-5" />
              </button>
              <p className="truncate text-lg font-bold">{active?.label ?? "Dashboard"}</p>
            </div>
            {messName && (
              <p className="hidden truncate text-sm text-slate-500 sm:block">
                <span className="font-medium text-slate-700">{messName}</span>
              </p>
            )}
          </div>
          {banner}
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 print:p-0">
          <div className="mx-auto max-w-6xl print:max-w-none">{children}</div>
        </main>
      </div>
    </div>
  );
}
