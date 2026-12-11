"use client";

import { useState } from "react";
import DepositDialog from "./DepositDialog";

export default function AddDepositButton({
  members,
  defaultDate,
  minDate,
  maxDate,
}: {
  members: { id: string; name: string }[];
  defaultDate: string;
  minDate: string;
  maxDate: string;
}) {
  const [open, setOpen] = useState(false);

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
        members={members}
        defaultDate={defaultDate}
        minDate={minDate}
        maxDate={maxDate}
      />
    </>
  );
}
