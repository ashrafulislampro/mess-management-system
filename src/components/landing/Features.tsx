const features = [
  { icon: "🍽️", title: "Meal Sheet", text: "সকাল, দুপুর ও রাতের মিল। হাফ মিল ও গেস্ট মিলসহ প্রতিদিনের হিসাব।" },
  { icon: "💰", title: "Balance Sheet", text: "কে কত টাকা জমা দিয়েছে এবং কার কত বাকি, এক নজরে দেখুন।" },
  { icon: "🛒", title: "Market Sheet", text: "দৈনিক বাজারের খরচ কে কী কিনেছে, তার পূর্ণ তালিকা।" },
  { icon: "💡", title: "Utility Bills", text: "গ্যাস, বুয়া, ইন্টারনেট ইত্যাদি বিল সব সদস্যের মধ্যে সমান ভাগ।" },
  { icon: "🔒", title: "Month Closing", text: "মাস শেষে হিসাব লক হয় এবং ব্যালেন্স পরের মাসে carry forward হয়।" },
  { icon: "🛡️", title: "Roles & History", text: "Admin, Editor, Commentor, Viewer। প্রতিটি পরিবর্তনের ইতিহাস সংরক্ষিত থাকে।" },
];

export default function Features() {
  return (
    <section id="features" className="mx-auto max-w-6xl px-4 py-16">
      <div className="text-center">
        <h2 className="text-3xl font-bold">সবকিছু এক জায়গায়</h2>
        <p className="mt-2 text-slate-600">মেসের প্রতিদিনের হিসাব সহজ করতে যা যা দরকার।</p>
      </div>
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((f) => (
          <div key={f.title} className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:shadow-md">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-2xl">{f.icon}</div>
            <h3 className="mt-4 text-lg font-semibold">{f.title}</h3>
            <p className="mt-1 text-sm text-slate-600">{f.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
