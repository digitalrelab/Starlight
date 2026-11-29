import { BubbleChatIcon } from "@hugeicons-pro/core-stroke-rounded";
import { type EntryRef, type LinkTarget, linkTargetOf } from "@starlight/client";
import type { RenderLink } from "@starlight/markdown";
import { cn, Icon } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { Link, type LinkOptions } from "@tanstack/react-router";
import { type MouseEvent, type ReactNode, use } from "react";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { EntryLinkContext } from "./entry-link-context.ts";
import { useOpenEntry } from "./use-follow-link.ts";

interface ChipProps {
  readonly icon: ReactNode;
  readonly label: ReactNode;
  readonly link?: LinkOptions | undefined;
  readonly unresolved?: string | undefined;
  readonly onClick?: (event: MouseEvent) => void;
}

const Chip = ({ icon, label, link, unresolved, onClick }: ChipProps) => {
  const className = cn(
    "inline-flex items-baseline gap-1 rounded-md px-1.5 align-baseline no-underline focus-ring [&>:is(svg,img)]:self-center",
    unresolved ? "bg-neutral-subtle text-subtlest" : "bg-neutral text-default highlighted:bg-neutral-hovered",
  );
  return link ? (
    <Link {...link} title={unresolved} className={className} onClick={onClick}>
      {icon}
      {label}
    </Link>
  ) : (
    <span title={unresolved} className={className}>
      {icon}
      {label}
    </span>
  );
};

const ICON_SIZE = 14;
const MISSING = "No longer exists";

const EntryChip = ({ entry, label }: { readonly entry: EntryRef; readonly label: ReactNode }) => {
  const { queries } = useStarlight();
  const { data: located, isError } = useQuery(queries.locatedEntry(entry));
  const open = useOpenEntry();
  const linkOf = use(EntryLinkContext);
  return (
    <Chip
      onClick={(event) => {
        event.preventDefault();
        void open(entry);
      }}
      icon={
        <EntryIcon
          kind={located ? itemKindOf(located.entry) : "other"}
          token={located?.token ?? null}
          size={ICON_SIZE}
        />
      }
      label={label}
      link={located && linkOf(located)}
      unresolved={isError ? MISSING : located?.location === null ? "Not in a project" : undefined}
    />
  );
};

const PathChip = ({
  projectId,
  path,
  label,
}: {
  readonly projectId: string;
  readonly path: string;
  readonly label: ReactNode;
}) => {
  const { queries } = useStarlight();
  const { data: entry, isError } = useQuery(queries.resolvedEntry({ _tag: "Project", id: projectId }, path));
  return entry ? (
    <EntryChip entry={entry} label={label} />
  ) : (
    <Chip
      icon={<EntryIcon kind="other" token={null} size={ICON_SIZE} />}
      label={label}
      unresolved={isError ? MISSING : undefined}
    />
  );
};

const ChatChip = ({ id, label }: { readonly id: string; readonly label: ReactNode }) => {
  const { queries } = useStarlight();
  const { data: chat, isSuccess } = useQuery({
    ...queries.chats(),
    select: (chats) => chats.find((candidate) => candidate.id === id),
  });
  return (
    <Chip
      icon={<Icon icon={BubbleChatIcon} size={ICON_SIZE} className="text-subtle" />}
      label={label}
      link={chat && chatLink(chat)}
      unresolved={isSuccess && !chat ? MISSING : undefined}
    />
  );
};

type Target =
  | Exclude<LinkTarget, { readonly _tag: "Path" }>
  | { readonly _tag: "Path"; readonly projectId: string; readonly path: string };

const targetOf = (url: string, projectId: string | null): Target | undefined => {
  const target = linkTargetOf(url);
  if (target?._tag !== "Path") return target;
  return projectId === null ? undefined : { ...target, projectId };
};

const chipOf = (target: Target, label: ReactNode) => {
  switch (target._tag) {
    case "Entry":
      return <EntryChip entry={target.ref} label={label} />;
    case "Path":
      return <PathChip projectId={target.projectId} path={target.path} label={label} />;
    case "Chat":
      return <ChatChip id={target.id} label={label} />;
  }
};

export const referenceLinks = (projectId: string | null) => ({
  recognizes: (url: string) => targetOf(url, projectId) !== undefined,
  render: (({ url, label }) => {
    const target = targetOf(url, projectId);
    return target && chipOf(target, label);
  }) satisfies RenderLink,
});

export const renderReference = referenceLinks(null).render;
