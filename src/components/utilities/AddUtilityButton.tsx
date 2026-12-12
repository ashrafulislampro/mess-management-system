"use client";

import { useState } from "react";
import UtilityDialog from "./UtilityDialog";

export default function AddUtilityButton({ year, month }: { year: number; month: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
        + বিল যোগ করুন
      </button>
      <UtilityDialog open={open} onClose={() => setOpen(false)} mode="add" year={year} month={month} />
    </>
  );
}
