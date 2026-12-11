"use client";

import { useState, useTransition } from "react";
import { addCommentAction } from "@/actions/issue.actions";
import { inputClass } from "@/components/forms/AuthShell";
import { actionErrorMessage } from "@/lib/client-error";

export default function CommentForm({ issueId }: { issueId: string }) {
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      try {
        const res = await addCommentAction(issueId, { body });
        if (res.error) setError(res.error);
        else setBody("");
      } catch (err) {
        setError(actionErrorMessage(err));
      }
    });
  }

  return (
    <form onSubmit={submit} className="mt-4">
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={3}
        maxLength={1000}
        placeholder="আপনার মন্তব্য লিখুন..."
        className={`${inputClass} resize-none`}
      />
      <div className="mt-2 flex items-center gap-3">
        <button
          type="submit"
          disabled={pending || !body.trim()}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          {pending ? "পাঠানো হচ্ছে..." : "মন্তব্য করুন"}
        </button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    </form>
  );
}
