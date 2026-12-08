import Image from "next/image";
import { siteConfig } from "@/lib/site-config";

const labels: Record<string, string> = {
  github: "GitHub",
  linkedin: "LinkedIn",
  facebook: "Facebook",
  codeforces: "Codeforces",
  email: "Email",
};

export default function Creator() {
  const c = siteConfig.creator;
  const links = Object.entries(c.links).filter(([, url]) => url);

  return (
    <section id="creator" className="bg-slate-50">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-[320px_1fr]">
        <div className="mx-auto w-full max-w-xs">
          <div className="overflow-hidden rounded-3xl border-4 border-white shadow-xl">
            <Image
              src={c.photo}
              alt={`${c.nameEn} — ${c.role}`}
              width={640}
              height={638}
              className="aspect-square h-auto w-full object-cover"
            />
          </div>
        </div>

        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">নির্মাতার পরিচয়</p>
          <h2 className="mt-1 text-3xl font-bold">{c.name}</h2>
          <p className="mt-1 text-slate-600">
            {c.role} · <span className="font-medium">{c.brand}</span>
          </p>

          <div className="mt-5 space-y-3 text-slate-700">
            <p>
              আমি {c.name}, একজন সফটওয়্যার ইঞ্জিনিয়ার। কম্পিটিটিভ প্রোগ্রামিং আমার প্রিয় বিষয়, আর নতুন নতুন আইডিয়া নিয়ে কাজ করতে আমার ভালো লাগে।
            </p>
            <p>
              আমি বিশ্বাস করি, প্রযুক্তির আসল সার্থকতা মানুষের কল্যাণে। তাই মানুষের দৈনন্দিন জীবনের ছোট-বড় সমস্যার সফটওয়্যারভিত্তিক সমাধান তৈরি করে তাদের পাশে দাঁড়াতে চাই। এই মেস ম্যানেজমেন্ট সিস্টেম সেই চেষ্টারই একটি অংশ, যেন হিসাব নিয়ে মেসের সম্পর্কে কোনো ভুল বোঝাবুঝি না থাকে।
            </p>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {["Software Engineer", "Competitive Programming", "Solutions for people"].map((t) => (
              <span key={t} className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                {t}
              </span>
            ))}
          </div>

          {links.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-3">
              {links.map(([key, url]) => (
                <a
                  key={key}
                  href={key === "email" ? `mailto:${url}` : url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  {labels[key] ?? key}
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
