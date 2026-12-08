"use client";

import { useActionState } from "react";
import { registerAction, type RegisterState } from "@/actions/auth.actions";
import { buttonClass, inputClass, labelClass } from "./AuthShell";

const initial: RegisterState = {};

function FieldError({ errors }: { errors?: string[] }) {
  if (!errors?.length) return null;
  return <p className="mt-1 text-xs text-red-600">{errors[0]}</p>;
}

export default function RegisterForm() {
  const [state, formAction, isPending] = useActionState(registerAction, initial);
  const fe = state.fieldErrors;

  return (
    <form action={formAction} className="space-y-4">
      {state.error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
      )}
      <div>
        <label htmlFor="name" className={labelClass}>Full name</label>
        <input id="name" name="name" required defaultValue={state.values?.name} autoComplete="name" placeholder="আপনার নাম" className={inputClass} />
        <FieldError errors={fe?.name} />
      </div>
      <div>
        <label htmlFor="email" className={labelClass}>Email</label>
        <input id="email" name="email" type="email" required defaultValue={state.values?.email} autoComplete="email" placeholder="you@example.com" className={inputClass} />
        <FieldError errors={fe?.email} />
      </div>
      <div>
        <label htmlFor="phone" className={labelClass}>Mobile (ঐচ্ছিক)</label>
        <input id="phone" name="phone" type="tel" defaultValue={state.values?.phone} autoComplete="tel" placeholder="01XXXXXXXXX" className={inputClass} />
        <FieldError errors={fe?.phone} />
      </div>
      <div>
        <label htmlFor="password" className={labelClass}>Password</label>
        <input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="কমপক্ষে ৮ অক্ষর" className={inputClass} />
        <FieldError errors={fe?.password} />
      </div>
      <div>
        <label htmlFor="confirmPassword" className={labelClass}>Confirm password</label>
        <input id="confirmPassword" name="confirmPassword" type="password" required autoComplete="new-password" placeholder="আবার লিখুন" className={inputClass} />
        <FieldError errors={fe?.confirmPassword} />
      </div>
      <button type="submit" disabled={isPending} className={buttonClass}>
        {isPending ? "অপেক্ষা করুন..." : "Create account"}
      </button>
    </form>
  );
}
