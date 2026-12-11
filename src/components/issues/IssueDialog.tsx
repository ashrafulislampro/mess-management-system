"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { IssueType } from "@prisma/client";
import Modal from "@/components/ui/Modal";
import { createIssueAction } from "@/actions/issue.actions";
import { inputClass, labelClass } from "@/components/forms/AuthShell";
import { actionErrorMessage } from "@/lib/client-error";
import { ISSUE_TYPE_HINT, ISSUE_TYPE_LABEL } from "@/lib/issues";

export type IssueDialogProps = {
  open: boolean;
  onClose: () => void;
  members: { id: string; name: string }[];
  /** নিজের membership id; MEMBER ধরনে নিজেকে বাদ দেওয়া হয় */
  selfId?: string;
  defaultType: IssueType;
  lockType?: boolean;
  defaultMembershipId?: string;
  defaultDate?: string;
  maxDate: string;
};

const TYPES: IssueType[] = ["MEAL", "DEPOSIT", "MEMBER", "OTHER"];

function Body({
  onClose, members, selfId, defaultType, lockType, defaultMembershipId, defaultDate, maxDate,
}: Omit<IssueDialogProps, "open">) {
  const router = useRouter();
  const [type, setType] = useState<IssueType>(defaultType);
  const [membershipId, setMembershipId] = useState(defaultMembershipId ?? "");
  const [date, setDate] = useState(defaultDate ?? maxDate);
  const [meals, setMeals] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const selectable = type === "MEMBER" ? members.filter((m) => m.id !== selfId) : members;
  const effectiveMember = selectable.some((m) => m.id === membershipId) ? membershipId : "";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const payload: Record<string, unknown> = { type, description: description.trim() || undefined };
    if (type !== "OTHER") {
      if (!effectiveMember) {
        setError("সদস্য বাছুন");
        return;
      }
      payload.targetMembershipId = effectiveMember;
    }
    if (type === "MEAL") {
      payload.date = date;
      if (meals.trim()) payload.claimedMeals = Number(meals);
    }
    if (type === "DEPOSIT") {
      const v = Number(amount);
      if (!amount.trim() || !Number.isFinite(v) || v <= 0) {
        setError("সঠিক জমার পরিমাণ লিখুন");
        return;
      }
      payload.claimedAmount = v;
      if (date) payload.date = date;
    }

    startTransition(async () => {
      try {
        const res = await createIssueAction(payload);
        if (res.error) {
          setError(res.error);
          return;
        }
        onClose();
        router.push(`/issues/${res.id}`);
      } catch (err) {
        setError(actionErrorMessage(err));
      }
    });
  }

  const memberLabel =
    type === "MEAL" ? "কার মিল?" : type === "DEPOSIT" ? "কার জমা?" : "কোন সদস্য mess ছেড়েছেন?";

  return (
    <form onSubmit={submit} className="p-6">
      <h2 className="text-lg font-semibold">সমস্যা জানান</h2>
      <p className="mt-1 text-sm text-slate-600">Admin ও Editor বিষয়টি দেখে সমাধান করবেন। আপনি আলোচনায় মন্তব্য করতে পারবেন।</p>

      {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="mt-4 space-y-4">
        {!lockType && (
          <div>
            <label htmlFor="iss-type" className={labelClass}>কী ধরনের সমস্যা?</label>
            <select
              id="iss-type"
              value={type}
              onChange={(e) => {
                setType(e.target.value as IssueType);
                setError("");
              }}
              className={inputClass}
            >
              {TYPES.map((t) => (
                <option key={t} value={t}>{ISSUE_TYPE_LABEL[t]}</option>
              ))}
            </select>
            <p className="mt-1 text-xs text-slate-500">{ISSUE_TYPE_HINT[type]}</p>
          </div>
        )}

        {type !== "OTHER" && (
          <div>
            <label htmlFor="iss-member" className={labelClass}>{memberLabel}</label>
            <select
              id="iss-member"
              value={effectiveMember}
              onChange={(e) => setMembershipId(e.target.value)}
              className={inputClass}
            >
              <option value="">— বাছুন —</option>
              {selectable.map((m) => (
                <option key={m.id} value={m.id}>{m.name}{m.id === selfId ? " (আমি)" : ""}</option>
              ))}
            </select>
          </div>
        )}

        {type === "MEAL" && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="iss-date" className={labelClass}>কোন তারিখের মিল?</label>
              <input id="iss-date" type="date" value={date} max={maxDate} required onChange={(e) => setDate(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="iss-meals" className={labelClass}>সঠিক মোট মিল (ঐচ্ছিক)</label>
              <input id="iss-meals" type="number" inputMode="decimal" min="0" step="0.5" value={meals} onChange={(e) => setMeals(e.target.value)} placeholder="যেমন: 2" className={inputClass} />
            </div>
          </div>
        )}

        {type === "DEPOSIT" && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="iss-amount" className={labelClass}>জমার পরিমাণ (৳)</label>
              <input id="iss-amount" type="number" inputMode="decimal" min="1" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required placeholder="যেমন: 3000" className={inputClass} />
            </div>
            <div>
              <label htmlFor="iss-dep-date" className={labelClass}>কবে দিয়েছে (ঐচ্ছিক)</label>
              <input id="iss-dep-date" type="date" value={date} max={maxDate} onChange={(e) => setDate(e.target.value)} className={inputClass} />
            </div>
          </div>
        )}

        <div>
          <label htmlFor="iss-desc" className={labelClass}>
            {type === "OTHER" ? "সমস্যার বিবরণ" : "বিবরণ (ঐচ্ছিক)"}
          </label>
          <textarea
            id="iss-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            maxLength={1000}
            required={type === "OTHER"}
            placeholder={
              type === "MEAL"
                ? "যেমন: আমি সেদিন শুধু দুপুর ও রাতে খেয়েছি, সকালে ছিলাম না"
                : type === "DEPOSIT"
                ? "যেমন: মাসের শুরুতে bKash-এ দিয়েছি"
                : type === "MEMBER"
                ? "যেমন: গত সপ্তাহে mess ছেড়ে চলে গেছে"
                : "সমস্যাটি লিখুন"
            }
            className={`${inputClass} resize-none`}
          />
        </div>
      </div>

      <div className="mt-6 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
          বাতিল
        </button>
        <button type="submit" disabled={pending} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
          {pending ? "পাঠানো হচ্ছে..." : "জানান"}
        </button>
      </div>
    </form>
  );
}

export default function IssueDialog({ open, ...rest }: IssueDialogProps) {
  return (
    <Modal open={open} onClose={rest.onClose} maxWidth="max-w-lg">
      <Body {...rest} />
    </Modal>
  );
}
