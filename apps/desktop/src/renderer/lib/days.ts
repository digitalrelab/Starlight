import { formatDate, formatTime, MINUTE_MS } from "./format.ts";
import { useNow } from "./use-now.ts";

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

export const daysFrom = (epochMs: number, days: number) => {
  const date = new Date(epochMs);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days).getTime();
};

export const startOfToday = () => daysFrom(Date.now(), 0);

export const useToday = () => useNow(MINUTE_MS, startOfToday);

export const formatMoment = (epochMs: number, today: number) => {
  if (epochMs >= today) return `Today, ${formatTime(epochMs)}`;
  if (epochMs >= daysFrom(today, -1)) return `Yesterday, ${formatTime(epochMs)}`;
  return formatDate(epochMs);
};

const twoDigits = (part: number) => String(part).padStart(2, "0");

export const dayOf = (date: Date) =>
  `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;

export const startOfDay = (day: string) => {
  const [, year, month, date] = DAY.exec(day) ?? [];
  const start = new Date(Number(year), Number(month) - 1, Number(date));
  return dayOf(start) === day ? start.getTime() : Number.NaN;
};
