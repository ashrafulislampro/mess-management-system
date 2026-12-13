"use client";

import { deleteMealAction, saveDayMealsAction } from "@/actions/meal.actions";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import {
  GUEST_OPTIONS,
  OWN_OPTIONS,
  fmt,
  mealTotal,
  type MealValues,
} from "@/lib/meals";
import { useState, useTransition } from "react";

export type DayMember = {
  membershipId: string;
  name: string;
  mealId: string | null;
  status: "ACTIVE" | "PENDING_DELETE" | null;
  values: MealValues;
};

const ZERO: MealValues = {
  breakfast: 0,
  lunch: 0,
  dinner: 0,
  guestBreakfast: 0,
  guestLunch: 0,
  guestDinner: 0,
};

const BN = "০১২৩৪৫৬৭৮৯";
const bn = (s: string) => s.replace(/\d/g, (d) => BN[Number(d)]);

// [breakfast, lunch, dinner, বিবরণ]
const PRESETS: [number, number, number, string][] = [
  [1, 1, 1, "সব বেলা"],
  [0, 1, 1, "সকাল ছাড়া"],
  [1, 0, 1, "দুপুর ছাড়া"],
  [1, 1, 0, "রাত ছাড়া"],
  [0, 0, 1, "শুধু রাত"],
  [0, 1, 0, "শুধু দুপুর"],
  [1, 0, 0, "শুধু সকাল"],
  [0, 0, 0, "সব শূন্য"],
];

function Select({
  value,
  options,
  disabled,
  onChange,
  label,
}: {
  value: number;
  options: number[];
  disabled?: boolean;
  label: string;
  onChange: (v: number) => void;
}) {
  const opts = options.includes(value)
    ? options
    : [...options, value].sort((a, b) => a - b);
  return (
    <label className="flex flex-col text-[11px] text-slate-500">
      {label}
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-0.5 rounded-md border border-slate-300 bg-white px-1.5 py-1.5 text-sm text-slate-900 disabled:bg-slate-100"
      >
        {opts.map((o) => (
          <option key={o} value={o}>
            {fmt(o)}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function DayMealForm({
  date,
  dateLabel,
  members,
  isAdmin,
}: {
  date: string;
  dateLabel: string;
  members: DayMember[];
  isAdmin: boolean;
}) {
  const [rows, setRows] = useState<Record<string, MealValues>>(
    Object.fromEntries(members.map((m) => [m.membershipId, m.values])),
  );
  const [message, setMessage] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [pending, startTransition] = useTransition();
  const [target, setTarget] = useState<DayMember | null>(null);

  function set(id: string, key: keyof MealValues, v: number) {
    setRows((r) => ({ ...r, [id]: { ...r[id], [key]: v } }));
    setMessage(null);
  }

  // সব সক্রিয় সদস্যের breakfast-lunch-dinner একসাথে বসায় (guest মিল অপরিবর্তিত থাকে)
  function applyPreset(b: number, l: number, d: number) {
    setRows((r) => {
      const next = { ...r };
      for (const m of members) {
        if (m.status === "PENDING_DELETE") continue;
        next[m.membershipId] = {
          ...next[m.membershipId],
          breakfast: b,
          lunch: l,
          dinner: d,
        };
      }
      return next;
    });
    setMessage(null);
  }

  function save() {
    setMessage(null);
    startTransition(async () => {
      const payload = {
        date,
        rows: members
          .filter((m) => m.status !== "PENDING_DELETE")
          .map((m) => ({
            membershipId: m.membershipId,
            ...rows[m.membershipId],
          })),
      };
      const res = await saveDayMealsAction(payload);
      if (res.error) {
        setMessage({ type: "err", text: res.error });
        return;
      }
      const parts = [
        `নতুন ${res.created ?? 0}টি`,
        `আপডেট ${res.updated ?? 0}টি`,
      ];
      let text = `সংরক্ষণ হয়েছে (${parts.join(", ")})`;
      if (res.skipped?.length)
        text += `। ডিলিট-অনুরোধ অপেক্ষমাণ থাকায় বাদ: ${res.skipped.join(", ")}`;
      setMessage({ type: "ok", text });
    });
  }

  function doDelete(m: DayMember, reason: string) {
    if (!m.mealId) return;
    setTarget(null);
    setMessage(null);
    startTransition(async () => {
      const res = await deleteMealAction(m.mealId!, reason || undefined);
      if (res.error) {
        setMessage({ type: "err", text: res.error });
        return;
      }
      if (res.requested) {
        setMessage({
          type: "ok",
          text: "ডিলিটের অনুরোধ Admin-এর কাছে পাঠানো হয়েছে",
        });
      } else {
        setRows((r) => ({ ...r, [m.membershipId]: ZERO }));
        setMessage({ type: "ok", text: "এন্ট্রি ডিলিট হয়েছে" });
      }
    });
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Day entry</h2>
          <p className="text-sm text-slate-600">{dateLabel}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => applyPreset(1, 1, 1)}
            disabled={pending}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50 disabled:opacity-60"
          >
            সবার জন্য {bn("1-1-1")}
          </button>
          <select
            value=""
            disabled={pending}
            aria-label="সবার জন্য প্রিসেট"
            onChange={(e) => {
              if (!e.target.value) return;
              const [b, l, d] = e.target.value.split("-").map(Number);
              applyPreset(b, l, d);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm disabled:opacity-60"
          >
            <option value="">সবার জন্য অন্য প্রিসেট…</option>
            {PRESETS.map(([b, l, d, label]) => (
              <option key={`${b}-${l}-${d}`} value={`${b}-${l}-${d}`}>
                {bn(`${b}-${l}-${d}`)} ({label})
              </option>
            ))}
          </select>
        </div>
      </div>

      <ul className="mt-4 divide-y divide-slate-100">
        {members.map((m) => {
          const v = rows[m.membershipId];
          const locked = m.status === "PENDING_DELETE";
          return (
            <li key={m.membershipId} className="py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">
                  {m.name}
                  <span className="ml-2 text-xs font-normal text-slate-500">
                    মোট {fmt(mealTotal(v))}
                  </span>
                </p>
                {locked ? (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                    ডিলিট অনুরোধ অপেক্ষমাণ
                  </span>
                ) : m.mealId ? (
                  <button
                    type="button"
                    onClick={() => setTarget(m)}
                    disabled={pending}
                    className="text-xs font-medium text-red-600 hover:underline disabled:opacity-60"
                  >
                    {isAdmin ? "Delete" : "Request delete"}
                  </button>
                ) : null}
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
                <Select
                  label="Breakfast"
                  value={v.breakfast}
                  options={OWN_OPTIONS}
                  disabled={locked}
                  onChange={(x) => set(m.membershipId, "breakfast", x)}
                />
                <Select
                  label="Lunch"
                  value={v.lunch}
                  options={OWN_OPTIONS}
                  disabled={locked}
                  onChange={(x) => set(m.membershipId, "lunch", x)}
                />
                <Select
                  label="Dinner"
                  value={v.dinner}
                  options={OWN_OPTIONS}
                  disabled={locked}
                  onChange={(x) => set(m.membershipId, "dinner", x)}
                />
                <Select
                  label="Guest B"
                  value={v.guestBreakfast}
                  options={GUEST_OPTIONS}
                  disabled={locked}
                  onChange={(x) => set(m.membershipId, "guestBreakfast", x)}
                />
                <Select
                  label="Guest L"
                  value={v.guestLunch}
                  options={GUEST_OPTIONS}
                  disabled={locked}
                  onChange={(x) => set(m.membershipId, "guestLunch", x)}
                />
                <Select
                  label="Guest D"
                  value={v.guestDinner}
                  options={GUEST_OPTIONS}
                  disabled={locked}
                  onChange={(x) => set(m.membershipId, "guestDinner", x)}
                />
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={pending}
          className="rounded-lg bg-emerald-600 px-5 py-2.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          {pending ? "অপেক্ষা করুন..." : "Save day"}
        </button>
        {message && (
          <p
            className={`text-sm ${message.type === "ok" ? "text-emerald-700" : "text-red-600"}`}
          >
            {message.text}
          </p>
        )}
      </div>
      <ConfirmDialog
        open={target !== null}
        danger={isAdmin}
        title={isAdmin ? "এন্ট্রি ডিলিট করবেন?" : "ডিলিটের অনুরোধ পাঠাবেন?"}
        message={
          target
            ? isAdmin
              ? `${target.name}-এর ${dateLabel} তারিখের মিল এন্ট্রি ডিলিট হবে।`
              : `${target.name}-এর ${dateLabel} তারিখের এন্ট্রি। Admin অনুমোদন দিলে তবেই এটি ডিলিট হবে।`
            : ""
        }
        reasonLabel={isAdmin ? undefined : "কারণ (ঐচ্ছিক)"}
        reasonPlaceholder="যেমন: ভুল এন্ট্রি হয়েছে"
        confirmLabel={isAdmin ? "Delete" : "অনুরোধ পাঠান"}
        cancelLabel="বাতিল"
        onConfirm={(reason) => target && doDelete(target, reason)}
        onCancel={() => setTarget(null)}
      />
    </section>
  );
}
