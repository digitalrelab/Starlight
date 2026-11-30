import { BubbleChatIcon } from "@hugeicons-pro/core-stroke-rounded";
import { type EntryRef, type LinkTarget, linkTargetOf } from "@starlight/client";
import type { RenderLink } from "@starlight/markdown";
import { Icon } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { Chip, CHIP_ICON_SIZE } from "./chip.tsx";
import { useOpenEntry } from "./use-follow-link.ts";
import { MISSING, useLinkedChat, useLinkedEntry } from "./use-linked-reference.ts";

const EntryChip = ({ entry, label }: { readonly entry: EntryRef; readonly label: ReactNode }) => {
  const { located, link, unresolved } = useLinkedEntry(entry);
  const open = useOpenEntry();
  return (
    <Chip
      onClick={
        link &&
        ((event) => {
          event.preventDefault();
          void open(entry);
        })
      }
      icon={
        <EntryIcon
          kind={located ? itemKindOf(located.entry) : "other"}
          token={located?.token ?? null}
          size={CHIP_ICON_SIZE}
        />
      }
      label={label}
      link={link}
      unresolved={unresolved}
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
      icon={<EntryIcon kind="other" token={null} size={CHIP_ICON_SIZE} />}
      label={label}
      unresolved={isError ? MISSING : undefined}
    />
  );
};

const ChatChip = ({ id, label }: { readonly id: string; readonly label: ReactNode }) => {
  const { link, unresolved } = useLinkedChat(id);
  return (
    <Chip
      icon={<Icon icon={BubbleChatIcon} size={CHIP_ICON_SIZE} className="text-subtle" />}
      label={label}
      link={link}
      unresolved={unresolved}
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
