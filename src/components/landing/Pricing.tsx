import Link from "next/link";

const plans = [
  { name: "Monthly", note: "প্রতি মাসে নবায়ন", highlight: false },
  { name: "Yearly", note: "বছরে একবার, সাশ্রয়ী", highlight: true },
];

const included = [
  "সব সদস্যের জন্য সীমাহীন এন্ট্রি",
  "Meal, Balance, Market ও Utility sheet",
  "Month closing ও carry forward",
  "Role-based access ও পরিবর্তনের ইতিহাস",
];

export default function Pricing() {
  return (
    <section id="pricing" className="mx-auto max-w-6xl px-4 py-16">
      <div className="text-center">
        <h2 className="text-3xl font-bold">Pricing</h2>
        <p className="mt-2 text-slate-600">
          মূল্য শীঘ্রই জানানো হবে। Subscription আপাতত সিস্টেম অ্যাডমিন সক্রিয় করে দেবেন।
        </p>
      </div>
      <div className="mx-auto mt-10 grid max-w-3xl gap-5 sm:grid-cols-2">
        {plans.map((p) => (
          <div
            key={p.name}
            className={`rounded-2xl border p-6 ${p.highlight ? "border-emerald-500 shadow-lg" : "border-slate-200"}`}
          >
            <h3 className="text-xl font-semibold">{p.name}</h3>
            <p className="text-sm text-slate-500">{p.note}</p>
            <p className="mt-4 text-2xl font-bold text-slate-900">শীঘ্রই আসছে</p>
            <ul className="mt-4 space-y-2 text-sm text-slate-700">
              {included.map((i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-emerald-600">✓</span>
                  {i}
                </li>
              ))}
            </ul>
            <Link
              href="/register"
              className={`mt-6 block rounded-lg px-4 py-2.5 text-center font-semibold ${
                p.highlight
                  ? "bg-emerald-600 text-white hover:bg-emerald-700"
                  : "border border-slate-300 text-slate-700 hover:bg-slate-50"
              }`}
            >
              Get Started
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
