import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const session = (await getServerSession(authOptions))!;

  // পেজ থেকে সরাসরি Prisma দিয়ে ডেটা পড়া হচ্ছে
  const memberships = await prisma.membership.findMany({
    where: { userId: session.user.id },
    include: { mess: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div>
      <h1 className="text-2xl font-bold">স্বাগতম, {session.user.name}</h1>
      <p className="mt-1 text-slate-600">লগইন সফল হয়েছে। আসল dashboard পরের ধাপে তৈরি হবে।</p>

      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">আপনার Mess</h2>
        {memberships.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">
            আপনি এখনও কোনো mess-এ যুক্ত নন। (Join mess পেজ পরের ধাপে আসছে)
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {memberships.map((m) => (
              <li key={m.id} className="flex items-center justify-between py-2 text-sm">
                <span className="font-medium">{m.mess.name}</span>
                <span className="text-slate-500">
                  {m.role} · {m.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
