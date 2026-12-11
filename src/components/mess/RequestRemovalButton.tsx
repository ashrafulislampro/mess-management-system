"use client";

import { useState, useTransition } from "react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { requestMemberRemovalAction } from "@/actions/member.actions";

export default function RequestRemovalButton({ membershipId, name }: { membershipId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();

  function send(reason: string) {
    setOpen(false);
    setError("");
    startTransition(async () => {
      const res = await requestMemberRemovalAction(membershipId, reason || undefined);
      if (res.error) setError(res.error);
      else setSent(true);
    });
  }

  if (sent) {
    return <span className="rounded-full bg-yellow-100 px-2 py-0.5 text-xs font-medium text-yellow-900">সরানোর অনুরোধ পাঠানো হয়েছে</span>;
  }

  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <button
        onClick={() => setOpen(true)}
        disabled={pending}
        className="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-60"
      >
        Request removal
      </button>
      {error && <p className="text-xs text-red-600">{error}</p>}
      <ConfirmDialog
        open={open}
        danger
        title="সরানোর অনুরোধ পাঠাবেন?"
        message={`${name}-কে mess থেকে সরাতে Admin-এর অনুমোদন লাগবে। অনুমোদন পেলে তবেই তাকে সরানো হবে।`}
        reasonLabel="কারণ (ঐচ্ছিক)"
        reasonPlaceholder="যেমন: mess ছেড়ে চলে গেছে"
        confirmLabel="অনুরোধ পাঠান"
        cancelLabel="বাতিল"
        onConfirm={send}
        onCancel={() => setOpen(false)}
      />
    </div>
  );
}
