import CreateMessForm from "@/components/forms/CreateMessForm";
import JoinMessForm from "@/components/forms/JoinMessForm";
import { requireSession } from "@/lib/tenant";

export const metadata = { title: "Join or create mess" };

export default async function JoinMessPage() {
  const session = await requireSession();

  return (
    <div>
      <h1 className="text-2xl font-bold">Mess-এ যুক্ত হন</h1>
      <p className="mt-1 text-slate-600">
        নিজের mess তৈরি করুন, অথবা বন্ধুদের দেওয়া invite code দিয়ে যোগ দিন।
      </p>

      <div className="mt-6 grid gap-5 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold">Invite code দিয়ে Join</h2>
          <p className="mb-4 mt-1 text-sm text-slate-600">
            আপনার Admin-এর কাছ থেকে code নিন। যোগ দিতে কোনো subscription লাগে
            না।
          </p>
          <JoinMessForm />
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold">নতুন Mess তৈরি</h2>
          <p className="mb-4 mt-1 text-sm text-slate-600">
            আপনি হবেন এই mess-এর Admin। mess তৈরিতে সচল subscription লাগে।
          </p>
          <CreateMessForm isSuper={session.user.globalRole === "SUPER_ADMIN"} />
        </section>
      </div>
    </div>
  );
}
