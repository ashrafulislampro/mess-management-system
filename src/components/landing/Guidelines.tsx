const quotes = [
  "মেস মানে শুধু থাকার জায়গা নয়, এটি একটি ছোট পরিবার। সবার সুবিধা-অসুবিধা বুঝে চলুন।",
  "হিসাব পরিষ্কার থাকলে সম্পর্কও পরিষ্কার থাকে। প্রতিদিনের খরচ প্রতিদিনই লিখে রাখুন।",
  "নিজের কাজ নিজে করুন, আর অন্যের কাজে সামান্য সাহায্য করতে ভুলবেন না।",
  "রান্নাঘর ও বাথরুম ব্যবহারের পর যেমন পেয়েছিলেন, তেমন পরিষ্কার করে রাখুন।",
  "জমার টাকা সময়মতো দিন। এতে বাজার ও হিসাব দুটোই সহজ হয়।",
  "মতের অমিল হলে রাগ নয়, আলোচনা করুন। ছোট কথা থেকেই অনেক সময় বড় ঝগড়া শুরু হয়।",
];

export default function Guidelines() {
  return (
    <section id="guidelines" className="mx-auto max-w-6xl px-4 py-16">
      <div className="text-center">
        <h2 className="text-3xl font-bold">মেসে চলার কিছু কথা</h2>
        <p className="mt-2 text-slate-600">মিলেমিশে থাকলে মেসের জীবন আরও সুন্দর হয়।</p>
      </div>
      <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {quotes.map((q, i) => (
          <figure key={i} className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-5">
            <span className="text-4xl leading-none text-emerald-400">“</span>
            <blockquote className="-mt-2 text-slate-800">{q}</blockquote>
          </figure>
        ))}
      </div>
    </section>
  );
}
