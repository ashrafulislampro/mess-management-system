"use client";

import { useActionState } from "react";
import { createMessAction, type MessFormState } from "@/actions/mess.actions";
import { buttonClass, inputClass, labelClass } from "./AuthShell";

const initial: MessFormState = {};

export default function CreateMessForm() {
  const [state, formAction, isPending] = useActionState(createMessAction, initial);
  const fe = state.fieldErrors;

  return (
    <form action={formAction} className="space-y-4">
      {state.error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
      )}
      <div>
        <label htmlFor="name" className={labelClass}>Mess name</label>
        <input id="name" name="name" required defaultValue={state.values?.name} placeholder="যেমন: Sunrise Mess" className={inputClass} />
        {fe?.name && <p className="mt-1 text-xs text-red-600">{fe.name[0]}</p>}
      </div>
      <div>
        <label htmlFor="address" className={labelClass}>Address (ঐচ্ছিক)</label>
        <input id="address" name="address" defaultValue={state.values?.address} placeholder="এলাকা বা এলাকার নাম" className={inputClass} />
        {fe?.address && <p className="mt-1 text-xs text-red-600">{fe.address[0]}</p>}
      </div>
      <button type="submit" disabled={isPending} className={buttonClass}>
        {isPending ? "তৈরি হচ্ছে..." : "Create mess"}
      </button>
      <p className="text-xs text-slate-500">আপনি এই mess-এর Admin হবেন। তৈরির পর invite code পাবেন।</p>
    </form>
  );
}
