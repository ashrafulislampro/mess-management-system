"use client";

import { money } from "@/lib/money";

type Summary = {
  id: string;
  name: string;
  totalMeals: number;
  mealCost: number;
  utilityShare: number;
  totalCost: number;
  carryIn: number;
  totalDeposit: number;
  balance: number;
};

export default function ReportPrintView({
  summaries,
  messName,
  messAddress,
  monthLabel,
}: {
  summaries: Summary[];
  messName: string;
  messAddress: string;
  monthLabel: string;
}) {
  const totals = summaries.reduce(
    (t, s) => ({
      meals: t.meals + s.totalMeals,
      mealCost: t.mealCost + s.mealCost,
      utility: t.utility + s.utilityShare,
      deposit: t.deposit + s.totalDeposit,
      carry: t.carry + s.carryIn,
      balance: t.balance + s.balance,
    }),
    { meals: 0, mealCost: 0, utility: 0, deposit: 0, carry: 0, balance: 0 },
  );

  return (
    <div
      id="report-printable"
      className="relative rounded-2xl border border-slate-200 bg-white p-8 print:border-none print:p-0"
    >
      {/* Watermark only - logo removed from header */}
      <div className="absolute inset-0 flex items-center justify-center opacity-[0.03] pointer-events-none select-none overflow-hidden">
        <img src="/images/logo.webp" alt="Logo" className="w-[38rem]" />
      </div>

      <div className="mb-8 text-center">
        <h2 className="text-3xl font-bold">{messName}</h2>
        <p className="text-slate-600">{messAddress}</p>

        <h3 className="mt-2 text-xl font-semibold text-emerald-800 print:text-slate-900">
          {monthLabel} — চূড়ান্ত রিপোর্ট
        </h3>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-300 text-xs text-slate-500">
              <th className="p-3 text-left font-medium">Member</th>
              <th className="p-3 text-right font-medium">মিল</th>
              <th className="p-3 text-right font-medium">মিলের খরচ</th>
              <th className="p-3 text-right font-medium">Utility</th>
              <th className="p-3 text-right font-medium">মোট খরচ</th>
              <th className="p-3 text-right font-medium">আগের ব্যালেন্স</th>
              <th className="p-3 text-right font-medium">জমা</th>
              <th className="p-3 text-right font-medium">ব্যালেন্স</th>
            </tr>
          </thead>
          <tbody>
            {summaries.map((s) => (
              <tr key={s.id} className="border-b border-slate-100">
                <td className="p-3 font-medium">{s.name}</td>
                <td className="p-3 text-right">{s.totalMeals}</td>
                <td className="p-3 text-right">{money(s.mealCost)}</td>
                <td className="p-3 text-right">{money(s.utilityShare)}</td>
                <td className="p-3 text-right font-medium">
                  {money(s.totalCost)}
                </td>
                <td
                  className={`p-3 text-right ${s.carryIn < 0 ? "text-red-600" : s.carryIn > 0 ? "text-emerald-700" : ""}`}
                >
                  {money(s.carryIn)}
                </td>
                <td className="p-3 text-right text-emerald-700">
                  {money(s.totalDeposit)}
                </td>
                <td
                  className={`p-3 text-right font-bold ${s.balance < 0 ? "text-red-600" : s.balance > 0 ? "text-emerald-700" : ""}`}
                >
                  {money(s.balance)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-300 bg-slate-50 font-semibold">
              <td className="p-3">Total</td>
              <td className="p-3 text-right">{totals.meals}</td>
              <td className="p-3 text-right">{money(totals.mealCost)}</td>
              <td className="p-3 text-right">{money(totals.utility)}</td>
              <td className="p-3 text-right">
                {money(totals.mealCost + totals.utility)}
              </td>
              <td className="p-3 text-right">{money(totals.carry)}</td>
              <td className="p-3 text-right">{money(totals.deposit)}</td>
              <td
                className={`p-3 text-right font-bold ${totals.balance < 0 ? "text-red-600" : "text-emerald-700"}`}
              >
                {money(totals.balance)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="mt-8 flex justify-end print:hidden">
        <button
          onClick={() => window.print()}
          className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow hover:bg-emerald-700"
        >
          🖨️ প্রিন্ট / পিডিএফ ডাউনলোড
        </button>
      </div>

      <style jsx global>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 1cm;
          }
          body {
            background: white !important;
            -webkit-print-color-adjust: exact;
          }
          aside,
          header,
          nav,
          .print\\:hidden {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
}
