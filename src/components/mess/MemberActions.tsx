"use client";

import { useState, useTransition } from "react";
import type { MessRole } from "@prisma/client";
import {
  approveMemberAction,
  changeRoleAction,
  rejectMemberAction,
  removeMemberAction,
} from "@/actions/member.actions";

const ROLES: MessRole[] = ["ADMIN", "EDITOR", "COMMENTOR", "VIEWER"];

export default function MemberActions({
  membershipId,
  status,
  role,
}: {
  membershipId: string;
  status: "ACTIVE" | "PENDING";
  role: MessRole;
}) {
  const [selected, setSelected] = useState<MessRole>(status === "PENDING" ? "VIEWER" : role);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function run(fn: () => Promise<{ error?: string }>) {
    setError("");
    startTransition(async () => {
      const res = await fn();
      if (res.error) setError(res.error);
    });
  }

  const select = (
    <select
      value={selected}
      disabled={pending}
      onChange={(e) => {
        const r = e.target.value as MessRole;
        setSelected(r);
        if (status === "ACTIVE") run(() => changeRoleAction(membershipId, r));
      }}
      className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
    >
      {ROLES.map((r) => (
        <option key={r} value={r}>{r}</option>
      ))}
    </select>
  );

  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <div className="flex flex-wrap items-center gap-2">
        {select}
        {status === "PENDING" ? (
          <>
            <button
              disabled={pending}
              onClick={() => run(() => approveMemberAction(membershipId, selected))}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              Approve
            </button>
            <button
              disabled={pending}
              onClick={() => run(() => rejectMemberAction(membershipId))}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Reject
            </button>
          </>
        ) : (
          <button
            disabled={pending}
            onClick={() => {
              if (confirm("এই সদস্যকে mess থেকে সরাবেন? তার আগের এন্ট্রি মুছবে না।")) {
                run(() => removeMemberAction(membershipId));
              }
            }}
            className="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-60"
          >
            Remove
          </button>
        )}
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
