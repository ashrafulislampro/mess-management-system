const steps = [
  { n: 1, title: "Register করুন", text: "ইমেইল ও পাসওয়ার্ড দিয়ে অ্যাকাউন্ট খুলুন।" },
  { n: 2, title: "Mess তৈরি বা Join করুন", text: "নিজের mess খুলুন, অথবা invite code দিয়ে যোগ দিন। Admin অনুমোদন দিলে ডেটা দেখতে পাবেন।" },
  { n: 3, title: "হিসাব তুলুন", text: "Admin বা Editor মিল, জমা, বাজার ও ইউটিলিটি এন্ট্রি করবেন।" },
  { n: 4, title: "মাস শেষে হিসাব দেখুন", text: "Meal rate, প্রত্যেকের খরচ ও বাকি স্বয়ংক্রিয়ভাবে হিসাব হবে।" },
];

export default function HowItWorks() {
  return (
    <section id="how" className="bg-slate-50">
      <div className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-center text-3xl font-bold">কীভাবে কাজ করে</h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s) => (
            <div key={s.n} className="rounded-2xl bg-white p-5 shadow-sm">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600 font-bold text-white">{s.n}</span>
              <h3 className="mt-3 font-semibold">{s.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{s.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
