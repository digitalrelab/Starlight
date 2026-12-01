import type { ReactNode } from "react";
import { formatDate, formatDuration, formatTime } from "#renderer/lib/format.ts";

const Note = ({ children }: { readonly children: ReactNode }) => (
  <span className="flex h-control-sm items-center px-1 text-sm whitespace-nowrap text-subtle tabular-nums">
    {children}
  </span>
);

export const WorkedFor = ({ ms }: { readonly ms: number }) => <Note>Worked for {formatDuration(ms)}</Note>;

export const WaitedForUser = ({ ms }: { readonly ms: number }) => (
  <Note>Waited {formatDuration(ms)} for you</Note>
);

export const MessageTime = ({ at }: { readonly at: number }) => (
  <Note>
    <time dateTime={new Date(at).toISOString()} title={formatDate(at)}>
      {formatTime(at)}
    </time>
  </Note>
);
