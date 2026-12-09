"use client";

import { useActionState } from "react";
import { joinMessAction, type MessFormState } from "@/actions/mess.actions";
import { buttonClass, inputClass, labelClass } from "./AuthShell";

const initial: MessFormState = {};

export default function JoinMessForm() {
  const [state, formAction, isPending] = useActionState(joinMessAction, initial);

  return (
    <form action={formAction} className="space-y-4">
      {state.error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
      )}
      <div>
        <label htmlFor="inviteCode" className={labelClass}>Invite code</label>
        <input
          id="inviteCode"
          name="inviteCode"
          required
          defaultValue={state.values?.inviteCode}
          autoComplete="off"
          placeholder="যেমন: K7M2QX9A"
          className={`${inputClass} font-mono uppercase tracking-widest`}
        />
      </div>
      <button type="submit" disabled={isPending} className={buttonClass}>
        {isPending ? "পাঠানো হচ্ছে..." : "Send join request"}
      </button>
      <p className="text-xs text-slate-500">Admin অনুমোদন দিলে আপনি mess-এর ডেটা দেখতে পাবেন।</p>
    </form>
  );
}
