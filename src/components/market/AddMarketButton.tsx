"use client";

import { useState } from "react";
import MarketDialog from "./MarketDialog";

export default function AddMarketButton(props: {
  members: { id: string; name: string }[];
  defaultShopperId?: string;
  defaultDate: string;
  minDate: string;
  maxDate: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
        + বাজার যোগ করুন
      </button>
      <MarketDialog open={open} onClose={() => setOpen(false)} mode="add" {...props} />
    </>
  );
}
