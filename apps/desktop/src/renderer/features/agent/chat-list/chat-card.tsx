import type { ChatSummary } from "@starlight/client";
import { Icon, type IconProps } from "@starlight/icons";
import { StatusPill, type StatusTone } from "@starlight/ui";
import type { ReactNode } from "react";
import type { ActiveStatus } from "#renderer/features/agent/chat-status.ts";
import type { ShownPullRequest } from "#renderer/features/pull-requests/shown-pull-request.ts";
import { STATUS_LABELS } from "#renderer/features/agent/status-looks.ts";
import { useMostUrgentPullRequest } from "#renderer/features/agent/use-chat-pull-requests.ts";
import { ProviderIcon } from "#renderer/features/providers/provider-icon.tsx";
import { useEffortName, useModelName } from "#renderer/features/providers/use-model-name.ts";
import { NOTICE_LOOKS, STATE_LOOKS } from "#renderer/features/pull-requests/pull-request-looks.ts";
import { headLook, headName } from "#renderer/features/repositories/head.ts";
import { PLACES } from "#renderer/features/worktrees/places.ts";
import { formatAge, formatCalendarDay, MINUTE_MS } from "#renderer/lib/format.ts";
import { useNow } from "#renderer/lib/use-now.ts";

const STATUS_TONES: Record<ActiveStatus, StatusTone> = {
  waiting: "warning",
  failed: "danger",
  interrupted: "warning",
  replying: "neutral",
  unread: "brand",
};

interface FactProps {
  readonly glyph: ReactNode;
  readonly trailing?: ReactNode;
  readonly children: ReactNode;
}

const Fact = ({ glyph, trailing, children }: FactProps) => (
  <li className="flex min-w-0 items-center gap-2">
    <span className="flex shrink-0">{glyph}</span>
    <span className="min-w-0 flex-1 truncate">{children}</span>
    {trailing ? <span className="shrink-0">{trailing}</span> : null}
  </li>
);

const FactIcon = ({ icon, color }: { readonly icon: IconProps["icon"]; readonly color?: string }) => (
  <Icon icon={icon} size={14} className={color ?? "text-subtlest"} />
);

const PullRequestFact = ({ pullRequest }: { readonly pullRequest: ShownPullRequest }) => {
  const { icon, color } = STATE_LOOKS[pullRequest.state];
  const notice = pullRequest.notice && NOTICE_LOOKS[pullRequest.notice];
  return (
    <Fact
      glyph={<FactIcon icon={icon} color={color} />}
      trailing={notice ? <span className={notice.color}>{notice.shortText ?? notice.text}</span> : null}
    >
      <span className="text-subtlest tabular-nums">#{pullRequest.number}</span> {pullRequest.title}
    </Fact>
  );
};

const updatedLabel = (age: string) => (age === "now" ? "Updated just now" : `Updated ${age} ago`);

interface Props {
  readonly chat: ChatSummary;
  readonly status: ActiveStatus | undefined;
}

export const ChatCard = ({ chat, status }: Props) => {
  const { title, head, projectId, workingProjectId, provider, createdAt, updatedAt } = chat;
  const pullRequest = useMostUrgentPullRequest(chat);
  const modelName = useModelName(chat);
  const effortName = useEffortName(chat);
  const now = useNow(MINUTE_MS);
  const place = workingProjectId === projectId ? PLACES.project : PLACES.copy;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col items-start gap-2">
        <p className="line-clamp-3 font-medium wrap-anywhere">{title}</p>
        {status ? (
          <StatusPill tone={STATUS_TONES[status]} pulse={status === "replying"}>
            {STATUS_LABELS[status]}
          </StatusPill>
        ) : null}
      </div>
      <ul className="flex flex-col gap-1.5 text-sm text-subtle">
        <Fact glyph={<FactIcon icon={place.icon} />}>{place.label}</Fact>
        {head ? <Fact glyph={<FactIcon icon={headLook(head).icon} />}>{headName(head)}</Fact> : null}
        {pullRequest ? <PullRequestFact pullRequest={pullRequest} /> : null}
        {modelName ? (
          <Fact
            glyph={<ProviderIcon provider={provider} size={14} />}
            trailing={effortName ? <span className="text-subtlest">{effortName}</span> : null}
          >
            {modelName}
          </Fact>
        ) : null}
      </ul>
      <p className="flex justify-between gap-2 border-t border-default pt-2.5 text-xs text-subtlest tabular-nums">
        <span className="truncate">Started {formatCalendarDay(createdAt)}</span>
        <span className="shrink-0">{updatedLabel(formatAge(now - updatedAt))}</span>
      </p>
    </div>
  );
};
