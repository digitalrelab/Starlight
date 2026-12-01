import type { ReactNode } from "react";
import { formatMoment, useToday } from "#renderer/lib/days.ts";
import { formatDate, formatDuration, formatTime } from "#renderer/lib/format.ts";

interface NoteProps {
  readonly title?: string;
  readonly children: ReactNode;
}

const Note = ({ title, children }: NoteProps) => (
  <span
    title={title}
    className="flex h-control-sm items-center px-1 text-sm whitespace-nowrap text-subtle tabular-nums"
  >
    {children}
  </span>
);

export const WorkedFor = ({ ms }: { readonly ms: number }) => <Note>Worked for {formatDuration(ms)}</Note>;

export const WaitedForUser = ({ ms }: { readonly ms: number }) => (
  <Note>Waited {formatDuration(ms)} for you</Note>
);

export const MessageTime = ({ at }: { readonly at: number }) => (
  <Note title={formatDate(at)}>{formatTime(at)}</Note>
);

export const TimeBreak = ({ at }: { readonly at: number }) => (
  <span className="self-center text-sm text-subtle tabular-nums">{formatMoment(at, useToday())}</span>
);
