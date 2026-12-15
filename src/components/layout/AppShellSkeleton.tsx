// সেশন ও ডেটা আসার আগে মুহূর্তের জন্য দেখানো স্থির কাঠামো (sidebar + navbar)
export default function AppShellSkeleton() {
  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-50 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-14 items-center gap-2.5 border-b border-slate-100 px-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-lg font-bold text-white">M</span>
          <span className="text-lg font-bold">Mess Manager</span>
        </div>
        <div className="flex-1 space-y-2 px-3 py-4">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100" />
          ))}
        </div>
      </aside>
      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-14 items-center border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="h-5 w-40 animate-pulse rounded bg-slate-200" />
        </header>
        <main className="flex-1 px-4 py-6 sm:px-6">
          <div className="mx-auto max-w-6xl space-y-4">
            <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
            <div className="grid gap-3 sm:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-24 animate-pulse rounded-2xl bg-white ring-1 ring-slate-200" />
              ))}
            </div>
            <div className="h-64 animate-pulse rounded-2xl bg-white ring-1 ring-slate-200" />
          </div>
        </main>
      </div>
    </div>
  );
}
