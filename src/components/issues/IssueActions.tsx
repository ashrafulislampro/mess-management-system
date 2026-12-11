"use client";

import { useState, useTransition } from "react";
import type { IssueType } from "@prisma/client";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { removeMemberFromIssueAction, resolveIssueAction } from "@/actions/issue.actions";
import { actionErrorMessage } from "@/lib/client-error";

type Dlg = null | "resolve" | "dismiss" | "remove";

export default function IssueActions({
  issueId,
  type,
  isAdmin,
  targetName,
}: {
  issueId: string;
  type: IssueType;
  isAdmin: boolean;
  targetName: string | null;
}) {
  const [dialog, setDialog] = useState<Dlg>(null);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [pending, startTransition] = useTransition();

  function resolve(outcome: "RESOLVED" | "DISMISSED", note: string) {
    setDialog(null);
    setError("");
    startTransition(async () => {
      try {
        const res = await resolveIssueAction(issueId, outcome, note);
        if (res.error) setError(res.error);
      } catch (err) {
        setError(actionErrorMessage(err));
      }
    });
  }

  function remove() {
    setDialog(null);
    setError("");
    setInfo("");
    startTransition(async () => {
      try {
        const res = await removeMemberFromIssueAction(issueId);
        if (res.error) setError(res.error);
        else if (res.requested) setInfo("সরানোর অনুরোধ Admin-এর কাছে পাঠানো হয়েছে।");
      } catch (err) {
        setError(actionErrorMessage(err));
      }
    });
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {type === "MEMBER" && (
          <button
            onClick={() => setDialog("remove")}
            disabled={pending}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          >
            {isAdmin ? "সদস্যকে সরান" : "সরানোর অনুরোধ পাঠান"}
          </button>
        )}
        <button
          onClick={() => setDialog("resolve")}
          disabled={pending}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          সমাধান হয়েছে
        </button>
        <button
          onClick={() => setDialog("dismiss")}
          disabled={pending}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          বাতিল করুন
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {info && <p className="mt-2 text-sm text-emerald-700">{info}</p>}

      <ConfirmDialog
        open={dialog === "resolve"}
        title="সমস্যাটি সমাধান হয়েছে?"
        message="নিশ্চিত করার আগে সংশ্লিষ্ট sheet-এর এন্ট্রি ঠিক করা হয়েছে কি না দেখে নিন।"
        reasonLabel="সমাধানের নোট (ঐচ্ছিক)"
        reasonPlaceholder="যেমন: মিল ২-এ ঠিক করা হয়েছে"
        confirmLabel="সমাধান হয়েছে"
        cancelLabel="ফিরে যান"
        onConfirm={(note) => resolve("RESOLVED", note)}
        onCancel={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === "dismiss"}
        danger
        title="সমস্যাটি বাতিল করবেন?"
        message="অভিযোগটি গ্রহণযোগ্য না হলে কারণ জানিয়ে বাতিল করুন।"
        reasonLabel="বাতিলের কারণ"
        reasonPlaceholder="যেমন: রেকর্ড ঠিকই আছে"
        confirmLabel="বাতিল করুন"
        cancelLabel="ফিরে যান"
        onConfirm={(note) => resolve("DISMISSED", note)}
        onCancel={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === "remove"}
        danger
        title={isAdmin ? "সদস্যকে সরাবেন?" : "সরানোর অনুরোধ পাঠাবেন?"}
        message={
          isAdmin
            ? `${targetName ?? "এই সদস্য"}-কে mess থেকে সরানো হবে এবং সমস্যাটি সমাধান হয়ে যাবে। তার আগের এন্ট্রি মুছবে না।`
            : `${targetName ?? "এই সদস্য"}-কে সরাতে Admin-এর অনুমোদন লাগবে। অনুমোদন পেলে তবেই তাকে সরানো হবে।`
        }
        confirmLabel={isAdmin ? "সরান" : "অনুরোধ পাঠান"}
        cancelLabel="বাতিল"
        onConfirm={remove}
        onCancel={() => setDialog(null)}
      />
    </div>
  );
}
