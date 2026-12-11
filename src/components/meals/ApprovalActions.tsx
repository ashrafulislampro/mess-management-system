"use client";

import { useState, useTransition } from "react";
import { approveRequestAction, rejectRequestAction } from "@/actions/approval.actions";

export default function ApprovalActions({ requestId, approveLabel = "Approve delete" }: { requestId: string; approveLabel?: string }) {
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function run(fn: () => Promise<{ error?: string }>) {
    setError("");
    startTransition(async () => {
      const res = await fn();
      if (res.error) setError(res.error);
    });
  }

  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <div className="flex gap-2">
        <button
          disabled={pending}
          onClick={() => run(() => approveRequestAction(requestId))}
          className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
        >
          {approveLabel}
        </button>
        <button
          disabled={pending}
          onClick={() => run(() => rejectRequestAction(requestId))}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          Reject
        </button>
      </div>
      {error && <p className="max-w-xs text-xs text-red-600">{error}</p>}
    </div>
  );
}
