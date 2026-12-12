"use client";

import { useState, useTransition } from "react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import MarketDialog, { type MarketInitial } from "./MarketDialog";
import { deleteMarketAction } from "@/actions/market.actions";
import { actionErrorMessage } from "@/lib/client-error";

export default function MarketRowActions({
  entry, members, isAdmin, minDate, maxDate,
}: {
  entry: MarketInitial;
  members: { id: string; name: string }[];
  isAdmin: boolean;
  minDate: string;
  maxDate: string;
}) {
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function doDelete(reason: string) {
    setDeleting(false);
    setError("");
    startTransition(async () => {
      try {
        const res = await deleteMarketAction(entry.id, reason || undefined);
        if (res.error) setError(res.error);
      } catch (err) {
        setError(actionErrorMessage(err));
      }
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-3 text-sm">
        <button onClick={() => setEditing(true)} disabled={pending} className="font-medium text-emerald-700 hover:underline disabled:opacity-60">Edit</button>
        <button onClick={() => setDeleting(true)} disabled={pending} className="font-medium text-red-600 hover:underline disabled:opacity-60">
          {isAdmin ? "Delete" : "Request delete"}
        </button>
      </div>
      {error && <p className="max-w-48 text-right text-xs text-red-600">{error}</p>}

      <MarketDialog
        open={editing}
        onClose={() => setEditing(false)}
        mode="edit"
        members={members}
        initial={entry}
        defaultDate={entry.date}
        minDate={minDate}
        maxDate={maxDate}
      />
      <ConfirmDialog
        open={deleting}
        danger={isAdmin}
        title={isAdmin ? "বাজারের এন্ট্রি ডিলিট করবেন?" : "ডিলিটের অনুরোধ পাঠাবেন?"}
        message={
          isAdmin
            ? `${entry.date} তারিখের ৳${entry.amount} বাজারের এন্ট্রি ডিলিট হবে।`
            : `${entry.date} তারিখের ৳${entry.amount} বাজারের এন্ট্রি। Admin অনুমোদন দিলে তবেই এটি ডিলিট হবে।`
        }
        reasonLabel={isAdmin ? undefined : "কারণ (ঐচ্ছিক)"}
        reasonPlaceholder="যেমন: একই এন্ট্রি দুবার হয়েছে"
        confirmLabel={isAdmin ? "Delete" : "অনুরোধ পাঠান"}
        cancelLabel="বাতিল"
        onConfirm={doDelete}
        onCancel={() => setDeleting(false)}
      />
    </div>
  );
}
