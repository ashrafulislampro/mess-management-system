"use client";

import { useState, useTransition } from "react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import UtilityDialog, { type UtilityInitial } from "./UtilityDialog";
import { deleteUtilityAction } from "@/actions/utility.actions";
import { actionErrorMessage } from "@/lib/client-error";

export default function UtilityRowActions({
  bill, year, month, isAdmin,
}: {
  bill: UtilityInitial;
  year: number;
  month: number;
  isAdmin: boolean;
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
        const res = await deleteUtilityAction(bill.id, reason || undefined);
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

      <UtilityDialog open={editing} onClose={() => setEditing(false)} mode="edit" year={year} month={month} initial={bill} />
      <ConfirmDialog
        open={deleting}
        danger={isAdmin}
        title={isAdmin ? "বিল ডিলিট করবেন?" : "ডিলিটের অনুরোধ পাঠাবেন?"}
        message={
          isAdmin
            ? `"${bill.title}" (৳${bill.amount}) বিল ডিলিট হবে।`
            : `"${bill.title}" (৳${bill.amount}) বিল। Admin অনুমোদন দিলে তবেই এটি ডিলিট হবে।`
        }
        reasonLabel={isAdmin ? undefined : "কারণ (ঐচ্ছিক)"}
        reasonPlaceholder="যেমন: ভুল বিল যোগ হয়েছে"
        confirmLabel={isAdmin ? "Delete" : "অনুরোধ পাঠান"}
        cancelLabel="বাতিল"
        onConfirm={doDelete}
        onCancel={() => setDeleting(false)}
      />
    </div>
  );
}
