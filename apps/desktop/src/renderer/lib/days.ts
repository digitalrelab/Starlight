import { MINUTE_MS } from "./format.ts";
import { useNow } from "./use-now.ts";

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

export const daysFrom = (epochMs: number, days: number) => {
  const date = new Date(epochMs);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days).getTime();
};

export const startOfToday = () => daysFrom(Date.now(), 0);

export const useToday = () => useNow(MINUTE_MS, startOfToday);

export const dayOf = (date: Date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, "0"))
    .join("-");

export const startOfDay = (day: string) => {
  const [, year, month, date] = DAY.exec(day) ?? [];
  const start = new Date(Number(year), Number(month) - 1, Number(date));
  return dayOf(start) === day ? start.getTime() : Number.NaN;
};
