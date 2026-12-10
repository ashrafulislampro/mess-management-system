"use client";

import { useRouter } from "next/navigation";

export default function DatePicker({ value, min, max }: { value: string; min: string; max: string }) {
  const router = useRouter();
  return (
    <input
      type="date"
      value={value}
      min={min}
      max={max}
      onChange={(e) => {
        if (e.target.value) router.push(`/meals?date=${e.target.value}`);
      }}
      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
    />
  );
}
