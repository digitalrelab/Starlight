const numberFormat = new Intl.NumberFormat();
const shortNumberFormat = new Intl.NumberFormat("en", { notation: "compact" });
const sizeFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const timeFormat = new Intl.DateTimeFormat(undefined, { timeStyle: "short" });
const listFormat = new Intl.ListFormat("en");
const units = ["B", "KB", "MB", "GB", "TB"] as const;

export const formatList = (items: ReadonlyArray<string>) => listFormat.format(items);

export const formatNumber = (value: number) => numberFormat.format(value);

export const formatShortNumber = (value: number) => shortNumberFormat.format(value);

export const formatTotal = (count: number, hasMore: boolean) => `${formatNumber(count)}${hasMore ? "+" : ""}`;

export const formatCount = (count: number, noun: string, plural = `${noun}s`) =>
  `${formatNumber(count)} ${count === 1 ? noun : plural}`;

export const formatItems = (count: number) => formatCount(count, "item");

export const formatVersion = (version: string) => `v${version}`;

export const formatSize = (bytes: number) => {
  let value = bytes;
  let unit = 0;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000;
    unit++;
  }
  return `${sizeFormat.format(value)} ${units[unit]}`;
};

export const formatDate = (epochMs: number) => dateFormat.format(epochMs);

export const formatTime = (epochMs: number) => timeFormat.format(epochMs);

const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const dayFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
const dayTimeFormat = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  hour: "numeric",
  minute: "2-digit",
});

const calendarDayFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

export const formatCalendarDay = (epochMs: number) => calendarDayFormat.format(epochMs);

export const formatWeekday = (epochMs: number) => weekdayFormat.format(epochMs);

export const formatDay = (epochMs: number) => dayFormat.format(epochMs);

export const formatDayTime = (epochMs: number) => dayTimeFormat.format(epochMs);

export const SECOND_MS = 1000;
export const MINUTE_MS = 60 * SECOND_MS;
export const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

const recencies = [
  [0, "Today"],
  [1, "Yesterday"],
  [7, "Previous 7 days"],
  [30, "Previous 30 days"],
] as const;

export const formatRecency = (epochMs: number) => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const days = Math.ceil((today - epochMs) / DAY_MS);
  return recencies.find(([within]) => days <= within)?.[1] ?? "Older";
};

const AGE_UNITS = [
  { suffix: "y", size: 365 * DAY_MS },
  { suffix: "w", size: 7 * DAY_MS },
  { suffix: "d", size: DAY_MS },
  { suffix: "h", size: HOUR_MS },
  { suffix: "m", size: MINUTE_MS },
] as const;

export const formatAgo = (ms: number) => {
  const unit = AGE_UNITS.find(({ size }) => ms >= size);
  return unit ? `${Math.floor(ms / unit.size)}${unit.suffix} ago` : "just now";
};

const SPAN_UNITS = [
  { suffix: "d", size: DAY_MS, within: Infinity },
  { suffix: "h", size: HOUR_MS, within: 24 },
  { suffix: "m", size: MINUTE_MS, within: 60 },
] as const;

const DURATION_UNITS = [...SPAN_UNITS, { suffix: "s", size: SECOND_MS, within: 60 }] as const;

const makeSpanFormat =
  (units: ReadonlyArray<(typeof DURATION_UNITS)[number]>, shortest: string) =>
  (ms: number, precision = 2) => {
    const counts = units.map(({ suffix, size, within }) => ({
      suffix,
      count: Math.floor(ms / size) % within,
    }));
    const first = counts.findIndex(({ count }) => count > 0);
    if (first === -1) return shortest;
    return counts
      .slice(first, first + precision)
      .filter(({ count }) => count > 0)
      .map(({ suffix, count }) => `${count}${suffix}`)
      .join(" ");
  };

export const formatSpan = makeSpanFormat(SPAN_UNITS, "<1m");

export const formatDuration = makeSpanFormat(DURATION_UNITS, "<1s");
