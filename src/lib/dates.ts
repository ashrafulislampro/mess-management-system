// তারিখ সংক্রান্ত helper। "আজ" গণনা হয় বাংলাদেশ সময় (Asia/Dhaka) অনুযায়ী।
// ডাটাবেসের @db.Date কলামে তারিখ UTC মধ্যরাত হিসেবে রাখা হয়।

export type YM = { year: number; month: number };
export type YMD = { year: number; month: number; day: number };

export const pad = (n: number) => String(n).padStart(2, "0");
export const toUtcDate = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));
export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const toDateStr = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
export const monthKey = (y: number, m: number) => `${y}-${pad(m)}`;

export function dhakaToday(): YMD {
  const s = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const [year, month, day] = s.split("-").map(Number);
  return { year, month, day };
}

export function parseMonthParam(v?: string): YM | null {
  const m = v?.match(/^(\d{4})-(\d{2})$/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  return month >= 1 && month <= 12 ? { year, month } : null;
}

export function parseDateStr(v?: string): YMD | null {
  const m = v?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const d = toUtcDate(year, month, day);
  const ok = d.getUTCFullYear() === year && d.getUTCMonth() + 1 === month && d.getUTCDate() === day;
  return ok ? { year, month, day } : null;
}

export function shiftMonth(y: number, m: number, delta: number): YM {
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
}

export const isFutureMonth = (y: number, m: number, today: YM) =>
  y > today.year || (y === today.year && m > today.month);

export function monthLabel(y: number, m: number) {
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    toUtcDate(y, m, 1)
  );
}

export function dateLabel(y: number, m: number, d: number) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(toUtcDate(y, m, d));
}
