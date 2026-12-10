"use client";

import { useState, useTransition } from "react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { regenerateInviteCodeAction } from "@/actions/mess.actions";

export default function InviteCodeCard({ messId, code: initialCode }: { messId: string; code: string }) {
  const [code, setCode] = useState(initialCode);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setError("কপি করা যায়নি, হাতে লিখে নিন");
    }
  }

  function regenerate() {
    setConfirmOpen(false);
    setError("");
    startTransition(async () => {
      const res = await regenerateInviteCodeAction(messId);
      if (res.error) setError(res.error);
      else if (res.code) setCode(res.code);
    });
  }

  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
      <p className="text-sm font-medium text-emerald-900">Invite code</p>
      <p className="mt-2 font-mono text-3xl font-bold tracking-widest text-emerald-800">{code}</p>
      <p className="mt-1 text-xs text-emerald-900/70">
        সদস্যদের এই code দিন। তারা Join mess পেজে এটি লিখে অনুরোধ পাঠাবে।
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={copy} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700">
          {copied ? "Copied ✓" : "Copy"}
        </button>
        <button onClick={() => setConfirmOpen(true)} disabled={pending} className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-sm font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-60">
          {pending ? "অপেক্ষা করুন..." : "Regenerate"}
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

      <ConfirmDialog
        open={confirmOpen}
        title="নতুন invite code তৈরি করবেন?"
        message="নতুন code তৈরি হলে পুরোনো code আর কাজ করবে না। যাদের হাতে পুরোনো code আছে, তাদের নতুনটি দিতে হবে।"
        confirmLabel="নতুন code তৈরি করুন"
        cancelLabel="বাতিল"
        onConfirm={regenerate}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
