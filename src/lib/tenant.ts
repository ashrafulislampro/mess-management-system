import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

export const ACTIVE_MESS_COOKIE = "activeMessId";

// রিকোয়েস্টের সময় একবারই সেশন ফেচ করা হয় (ক্যাশের মাধ্যমে)
export const requireSession = cache(async () => {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  return session;
});

async function loadMyMemberships(userId: string) {
  return prisma.membership.findMany({
    where: { userId },
    include: {
      mess: {
        select: { id: true, name: true, address: true, inviteCode: true },
      },
    },
    orderBy: { createdAt: "asc" },
  });
}

// cookie-তে রাখা mess, না থাকলে প্রথম ACTIVE mess
async function loadActiveMembership(userId: string) {
  const all = await getMyMemberships(userId);
  const active = all.filter((m) => m.status === "ACTIVE");
  const cookieId = (await cookies()).get(ACTIVE_MESS_COOKIE)?.value;
  return active.find((m) => m.messId === cookieId) ?? active[0] ?? null;
}

// পেজ রেন্ডারে একই রিকোয়েস্টে বারবার কুয়েরি এড়াতে cache
export const getMyMemberships = cache(loadMyMemberships);
export const getActiveMembership = cache(loadActiveMembership);

// server action থেকে cache ছাড়া ব্যবহার করুন
export { loadActiveMembership };

export async function requireActiveMembership() {
  const session = await requireSession();
  const membership = await getActiveMembership(session.user.id);
  if (!membership) redirect("/join-mess");
  return { session, membership };
}

// কেবল ACTIVE ADMIN হলেই membership ফেরত দেয়
export async function getAdminMembership(userId: string, messId: string) {
  const m = await prisma.membership.findUnique({
    where: { userId_messId: { userId, messId } },
  });
  return m && m.status === "ACTIVE" && m.role === "ADMIN" ? m : null;
}
