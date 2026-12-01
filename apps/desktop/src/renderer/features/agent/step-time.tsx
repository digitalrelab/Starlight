import { cn } from "@starlight/ui";
import { formatDuration, SECOND_MS } from "#renderer/lib/format.ts";
import { useNow } from "#renderer/lib/use-now.ts";

const LONG_MS = 10 * SECOND_MS;

const isLong = (ms: number) => ms >= LONG_MS;

interface TimeProps {
  readonly ms: number;
  readonly className?: string;
}

const Time = ({ ms, className }: TimeProps) => (
  <span className={cn("shrink-0 text-sm text-subtlest tabular-nums", className)}>{formatDuration(ms)}</span>
);

export const StepTime = ({ ms = 0 }: { readonly ms: number | undefined }) =>
  ms < SECOND_MS ? null : (
    <Time
      ms={ms}
      className={cn(
        !isLong(ms) &&
          "opacity-0 transition-opacity group-hover/step:opacity-100 group-has-focus-visible/step:opacity-100",
      )}
    />
  );

export const LiveStepTime = ({ since }: { readonly since: number }) => {
  const ms = useNow(SECOND_MS) - since;
  return isLong(ms) ? <Time ms={ms} /> : null;
};
