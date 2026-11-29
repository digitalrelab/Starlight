import { formatDuration } from "@starlight/media-player";
import { daysFrom, startOfDay } from "#renderer/lib/days.ts";
import { formatCalendarDay, formatNumber } from "#renderer/lib/format.ts";

const SEPARATOR = "..";

const TYPED_SEPARATOR = /\s*(?:\.\.|–|-|\bto\b)\s*/;

const DURATION = /^(?:(?:(\d+):)?(\d+):)?(\d+)$/;

export interface Range {
  readonly min: number | null;
  readonly max: number | null;
}

export interface RangeDraft {
  readonly low: string;
  readonly high: string;
}

interface Bounds {
  readonly parse: (text: string) => string | null;
  readonly from: (bound: string) => number;
  readonly to: (bound: string) => number;
  readonly format: (bound: string) => string;
  readonly draft: (bound: string) => string;
  readonly above: string;
  readonly below: string;
}

const AMOUNT = { above: "or more", below: "or less" };

export const NUMBERS: Bounds = {
  ...AMOUNT,
  parse: (text) => {
    const digits = text.replace(/[\s,]/g, "");
    return /^\d+(?:\.\d+)?$/.test(digits) ? String(Number(digits)) : null;
  },
  from: Number,
  to: Number,
  format: (bound) => formatNumber(Number(bound)),
  draft: (bound) => bound,
};

export const DURATIONS: Bounds = {
  ...AMOUNT,
  parse: (text) => {
    const [matched, hours = "0", minutes = "0", seconds = "0"] = DURATION.exec(text) ?? [];
    if (matched === undefined) return null;
    return String(Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds));
  },
  from: Number,
  to: (bound) => Number(bound) + 0.999,
  format: (bound) => formatDuration(Number(bound)),
  draft: (bound) => formatDuration(Number(bound)),
};

export const DAYS: Bounds = {
  parse: (text) => (Number.isNaN(startOfDay(text)) ? null : text),
  from: startOfDay,
  to: (day) => daysFrom(startOfDay(day), 1) - 1,
  format: (day) => formatCalendarDay(startOfDay(day)),
  draft: (day) => day,
  above: "or later",
  below: "or earlier",
};

const encode = (low: string, high: string) => `${low}${SEPARATOR}${high}`;

const draftOf = (value: string): RangeDraft | null => {
  const [low, high, ...rest] = value.split(SEPARATOR);
  return low === undefined || high === undefined || rest.length > 0 || low + high === ""
    ? null
    : { low, high };
};

export const exactly = (bound: string | number) => encode(String(bound), String(bound));

export const rangesOf = ({ parse, from, to, format, draft, above, below }: Bounds) => {
  const read = (value: string): Range | null => {
    const bounds = draftOf(value);
    if (!bounds) return null;
    const min = bounds.low === "" ? null : from(bounds.low);
    const max = bounds.high === "" ? null : to(bounds.high);
    return Number.isNaN(min) || Number.isNaN(max) || (min !== null && max !== null && min > max)
      ? null
      : { min, max };
  };

  const compose = (typed: RangeDraft) => {
    const [low, high] = [typed.low, typed.high].map((text) => (text.trim() === "" ? "" : parse(text.trim())));
    if (low == null || high == null) return null;
    const value = encode(low, high);
    return read(value) ? value : null;
  };

  return {
    read,
    compose,
    draftOf: (value: string): RangeDraft | null => {
      const bounds = draftOf(value);
      return (
        bounds && {
          low: bounds.low === "" ? "" : draft(bounds.low),
          high: bounds.high === "" ? "" : draft(bounds.high),
        }
      );
    },
    labelOf: (value: string) => {
      const bounds = draftOf(value);
      if (!bounds) return value;
      const { low, high } = bounds;
      if (low === "") return `${format(high)} ${below}`;
      if (high === "") return `${format(low)} ${above}`;
      return low === high ? format(low) : `${format(low)} – ${format(high)}`;
    },
    suggest: (term: string): ReadonlyArray<string> => {
      const [low = "", high, ...rest] = term.split(TYPED_SEPARATOR);
      if (low === "" || rest.length > 0) return [];
      const drafts =
        high === undefined
          ? [
              { low, high: low },
              { low, high: "" },
              { low: "", high: low },
            ]
          : [{ low, high }];
      return drafts.flatMap((typed) => compose(typed) ?? []);
    },
  };
};

export type Ranges = ReturnType<typeof rangesOf>;
