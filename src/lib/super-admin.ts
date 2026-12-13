import { redirect } from "next/navigation";
import { requireSession } from "@/lib/tenant";

// পেজের জন্য: Super Admin না হলে Dashboard-এ পাঠায়
export async function requireSuperAdmin() {
  const session = await requireSession();
  if (session.user.globalRole !== "SUPER_ADMIN") redirect("/dashboard");
  return session;
}

// server action-এর জন্য: redirect না করে কারণ ফেরত দেয়
export async function superAdminContext() {
  const session = await requireSession();
  if (session.user.globalRole !== "SUPER_ADMIN") return { error: "এই কাজের অনুমতি শুধু Super Admin-এর" as const };
  return { session };
}
