import { prisma } from "@/lib/prisma";
import { dhakaToday, isFutureMonth, type YMD } from "@/lib/dates";

// তারিখ অনুযায়ী লেখার উপযোগী (OPEN) মাস ফেরত দেয়, না থাকলে চলতি মাসের জন্য তৈরি করে।
export async function getWritableMonth(messId: string, date: YMD) {
  const today = dhakaToday();
  if (isFutureMonth(date.year, date.month, today)) {
    return { error: "ভবিষ্যতের মাসে এন্ট্রি দেওয়া যাবে না" as const };
  }

  const where = { messId_year_month: { messId, year: date.year, month: date.month } };
  let month = await prisma.messMonth.findUnique({ where });

  if (!month) {
    const isCurrent = date.year === today.year && date.month === today.month;
    if (!isCurrent) return { error: "এই মাস খোলা হয়নি" as const };
    month = await prisma.messMonth.upsert({
      where,
      update: {},
      create: { messId, year: date.year, month: date.month },
    });
  }

  if (month.status === "CLOSED") {
    return { error: "এই মাসের হিসাব বন্ধ, এন্ট্রি বদলানো যাবে না" as const };
  }
  return { month };
}
