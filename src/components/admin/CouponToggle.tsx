"use client";

import { useState, useTransition } from "react";
import { toggleCouponAction } from "@/actions/admin.actions";
import { actionErrorMessage } from "@/lib/client-error";

export default function CouponToggle({ couponId, isActive }: { couponId: string; isActive: boolean }) {
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function toggle() {
    setError("");
    startTransition(async () => {
      try {
        const res = await toggleCouponAction(couponId, !isActive);
        if (res.error) setError(res.error);
      } catch (err) {
        setError(actionErrorMessage(err));
      }
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        onClick={toggle}
        disabled={pending}
        className={`rounded-lg border px-3 py-1 text-xs font-medium disabled:opacity-60 ${
          isActive ? "border-red-200 text-red-600 hover:bg-red-50" : "border-emerald-300 text-emerald-700 hover:bg-emerald-50"
        }`}
      >
        {isActive ? "নিষ্ক্রিয় করুন" : "চালু করুন"}
      </button>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
