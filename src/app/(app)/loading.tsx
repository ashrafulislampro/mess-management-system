// পেজ বদলানোর সময় sidebar ও navbar স্থির থাকে, শুধু ভেতরের অংশে এই কাঠামো দেখায়
export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="লোড হচ্ছে">
      <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
      <div className="grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-2xl bg-white ring-1 ring-slate-200" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-2xl bg-white ring-1 ring-slate-200" />
    </div>
  );
}
