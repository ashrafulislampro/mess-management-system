"use client";

import { useState } from "react";
import DepositDialog from "./DepositDialog";

export default function AddDepositButton({
  members,
  defaultDate,
  minDate,
  maxDate,
  prefill,
}: {
  members: { id: string; name: string }[];
  prefill?: { membershipId?: string; amount?: number; date?: string };
  defaultDate: string;
  minDate: string;
  maxDate: string;
}) {
  // Issue থেকে এলে (prefill থাকলে) নিজে থেকেই খুলে যায়
  const [open, setOpen] = useState(!!prefill);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
      >
        + জমা যোগ করুন
      </button>
      <DepositDialog
        open={open}
        onClose={() => setOpen(false)}
        mode="add"
        prefill={prefill}
        members={members}
        defaultDate={defaultDate}
        minDate={minDate}
        maxDate={maxDate}
      />
    </>
  );
}
