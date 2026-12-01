import { formatMoment, useToday } from "#renderer/lib/days.ts";

export const TimeBreak = ({ at }: { readonly at: number }) => (
  <time dateTime={new Date(at).toISOString()} className="self-center text-sm text-subtle tabular-nums">
    {formatMoment(at, useToday())}
  </time>
);
