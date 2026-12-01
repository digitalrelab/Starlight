import type { ChatMessage } from "@starlight/client";
import { cn, Tooltip } from "@starlight/ui";
import { Fragment } from "react";
import { formatMoment, useToday } from "#renderer/lib/days.ts";
import { formatDate, formatDuration, formatTime, SECOND_MS } from "#renderer/lib/format.ts";

const TIME = "flex h-control-sm items-center px-1 text-sm whitespace-nowrap text-subtle tabular-nums";

interface TurnTimeProps {
  readonly endedAt: number;
  readonly timing: NonNullable<ChatMessage["turnTiming"]>;
}

const TurnTime = ({ endedAt, timing: { workedMs, waitedMs } }: TurnTimeProps) => {
  const worked = formatDuration(workedMs);
  const details = [
    { label: "Ended", value: formatDate(endedAt) },
    { label: "Worked", value: worked },
    ...(waitedMs >= SECOND_MS ? [{ label: "Waited for you", value: formatDuration(waitedMs) }] : []),
  ];
  return (
    <Tooltip
      closeOnClick={false}
      label={
        <span className="grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 tabular-nums">
          {details.map(({ label, value }) => (
            <Fragment key={label}>
              <span className="text-subtle">{label}</span>
              <span>{value}</span>
            </Fragment>
          ))}
        </span>
      }
    >
      <button
        type="button"
        aria-description={details.map(({ label, value }) => `${label}: ${value}`).join(", ")}
        className={cn(TIME, "cursor-default rounded-md focus-ring")}
      >
        {formatTime(endedAt)} · {worked}
      </button>
    </Tooltip>
  );
};

export const MessageTime = ({ createdAt, turnTiming }: Pick<ChatMessage, "createdAt" | "turnTiming">) =>
  turnTiming ? (
    <TurnTime endedAt={createdAt} timing={turnTiming} />
  ) : (
    <Tooltip closeOnClick={false} label={formatDate(createdAt)}>
      <span className={TIME}>{formatTime(createdAt)}</span>
    </Tooltip>
  );

export const TimeBreak = ({ at }: { readonly at: number }) => (
  <span className="self-center text-sm text-subtle tabular-nums">{formatMoment(at, useToday())}</span>
);
