import { money } from "@/lib/money";

type Point = { label: string; rate: number; current: boolean };

const H = 190; // চার্টের উচ্চতা (px)

// প্রতিটি bar-এর উচ্চতা px-এ ধরা হয়েছে, তাই % উচ্চতার সমস্যা নেই
export default function MealRateChart({ trend }: { trend: Point[] }) {
  if (trend.length === 0) return null;

  const rates = trend.map((t) => t.rate);
  const max = Math.max(...rates);
  const yMax = Math.max(10, Math.ceil((max * 1.18) / 10) * 10);
  const avg = rates.reduce((s, v) => s + v, 0) / rates.length;
  const hi = trend.reduce((a, b) => (b.rate > a.rate ? b : a));
  const lo = trend.reduce((a, b) => (b.rate < a.rate ? b : a));
  const px = (v: number) => Math.round((v / yMax) * H);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(yMax * f));

  let delta: { up: boolean; abs: number; pct: number; from: string; to: string } | null = null;
  if (trend.length >= 2) {
    const last = trend[trend.length - 1];
    const prev = trend[trend.length - 2];
    const diff = last.rate - prev.rate;
    delta = {
      up: diff > 0,
      abs: Math.abs(diff),
      pct: prev.rate > 0 ? (Math.abs(diff) / prev.rate) * 100 : 0,
      from: prev.label,
      to: `${last.label}${last.current ? " (আনুমানিক)" : ""}`,
    };
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-emerald-100 bg-gradient-to-br from-white via-white to-emerald-50 p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Meal rate-এর ধারা</h2>
          <p className="text-xs text-slate-500">মাস অনুযায়ী প্রতি মিলের খরচ</p>
        </div>
        {delta && delta.abs >= 0.005 && (
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              delta.up ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-800"
            }`}
          >
            {delta.up ? "▲" : "▼"} {money(Math.round(delta.abs * 100) / 100)} ({delta.pct.toFixed(1)}%) {delta.up ? "বেড়েছে" : "কমেছে"} · {delta.from} → {delta.to}
          </span>
        )}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        <div className="rounded-xl bg-white/80 p-3 ring-1 ring-slate-100">
          <p className="text-[11px] text-slate-500">গড় rate</p>
          <p className="mt-0.5 text-lg font-bold text-amber-600">{money(Math.round(avg * 100) / 100)}</p>
        </div>
        <div className="rounded-xl bg-white/80 p-3 ring-1 ring-slate-100">
          <p className="text-[11px] text-slate-500">সর্বনিম্ন · {lo.label}</p>
          <p className="mt-0.5 text-lg font-bold text-emerald-700">{money(Math.round(lo.rate * 100) / 100)}</p>
        </div>
        <div className="rounded-xl bg-white/80 p-3 ring-1 ring-slate-100">
          <p className="text-[11px] text-slate-500">সর্বোচ্চ · {hi.label}</p>
          <p className="mt-0.5 text-lg font-bold text-red-600">{money(Math.round(hi.rate * 100) / 100)}</p>
        </div>
      </div>

      <div className="mt-6 flex">
        {/* Y অক্ষের মান */}
        <div className="relative w-10 shrink-0" style={{ height: H }}>
          {ticks.map((t) => (
            <span key={t} className="absolute right-2 text-[10px] text-slate-400" style={{ bottom: px(t) - 6 }}>
              {t}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <div className="relative" style={{ height: H }}>
            {/* গ্রিড লাইন */}
            {ticks.map((t) => (
              <div key={t} className="absolute inset-x-0 border-t border-dashed border-slate-200" style={{ bottom: px(t) }} />
            ))}
            {/* গড় রেখা */}
            <div className="absolute inset-x-0 z-10 border-t-2 border-dashed border-amber-400/80" style={{ bottom: px(avg) }}>
              <span className="absolute -top-5 right-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                গড় {money(Math.round(avg))}
              </span>
            </div>

            <div className="absolute inset-0 z-20 flex items-end justify-around gap-3 px-2">
              {trend.map((t, i) => (
                <div
                  key={`${t.label}-${i}`}
                  className="group flex h-full flex-1 flex-col items-center justify-end"
                  title={`${t.label}${t.current ? " (আনুমানিক)" : ""}: ${money(Math.round(t.rate * 100) / 100)}`}
                >
                  <span
                    className={`mb-1 rounded-md px-1.5 py-0.5 text-xs font-bold transition-transform group-hover:-translate-y-0.5 ${
                      t.current ? "bg-emerald-100 text-emerald-800" : "bg-slate-800 text-white"
                    }`}
                    style={{ animation: `fade-up .6s ease-out ${i * 0.08 + 0.3}s both` }}
                  >
                    {money(Math.round(t.rate))}
                  </span>
                  <div
                    className={`w-full max-w-16 rounded-t-xl shadow-sm transition-all group-hover:brightness-110 ${
                      t.current ? "border-2 border-dashed border-emerald-400" : "bg-gradient-to-t from-emerald-700 via-emerald-500 to-emerald-300"
                    }`}
                    style={{
                      height: Math.max(8, px(t.rate)),
                      transformOrigin: "bottom",
                      animation: `bar-grow .7s cubic-bezier(.2,.8,.2,1) ${i * 0.08}s both`,
                      ...(t.current
                        ? { backgroundImage: "repeating-linear-gradient(45deg,#a7f3d0 0 6px,#d1fae5 6px 12px)" }
                        : {}),
                    }}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* মাসের নাম */}
          <div className="flex justify-around gap-3 border-t border-slate-300 px-2 pt-2">
            {trend.map((t, i) => (
              <div key={`${t.label}-l-${i}`} className="flex-1 text-center text-xs">
                <span className={t.current ? "font-semibold text-emerald-700" : "text-slate-600"}>{t.label}</span>
                {t.current && <span className="block text-[10px] text-emerald-600">চলতি</span>}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-gradient-to-t from-emerald-700 to-emerald-300" /> চূড়ান্ত rate
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm border border-dashed border-emerald-400 bg-emerald-100" /> চলতি মাসের আনুমানিক
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dashed border-amber-400" /> গড়
        </span>
      </div>
    </section>
  );
}
