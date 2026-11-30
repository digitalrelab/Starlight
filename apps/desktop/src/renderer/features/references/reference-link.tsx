import { BubbleChatIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { EntryRef, LinkBase } from "@starlight/client";
import type { RenderLink } from "@starlight/markdown";
import { Icon } from "@starlight/ui";
import type { ReactNode } from "react";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { Chip, CHIP_ICON_SIZE } from "./chip.tsx";
import { referenceTargetOf } from "./reference-target.ts";
import { useOpenEntry } from "./use-follow-link.ts";
import { useChatReference, useEntryReference, usePathReference } from "./use-reference.ts";

const EntryChip = ({ entry, label }: { readonly entry: EntryRef; readonly label: ReactNode }) => {
  const { icon, link, unresolved } = useEntryReference(entry);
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
      icon={<EntryIcon {...icon} size={CHIP_ICON_SIZE} />}
      label={label}
      link={link}
      unresolved={unresolved}
    />
  );
};

interface PathChipProps {
  readonly base: LinkBase;
  readonly path: string;
  readonly label: ReactNode;
}

const PathChip = ({ base, path, label }: PathChipProps) => {
  const { entry, unresolved } = usePathReference(base, path);
  return entry ? (
    <EntryChip entry={entry} label={label} />
  ) : (
    <Chip
      icon={<EntryIcon kind="other" token={null} size={CHIP_ICON_SIZE} />}
      label={label}
      unresolved={unresolved}
    />
  );
};

const ChatChip = ({ id, label }: { readonly id: string; readonly label: ReactNode }) => {
  const { link, unresolved } = useChatReference(id);
  return (
    <Chip
      icon={<Icon icon={BubbleChatIcon} size={CHIP_ICON_SIZE} className="text-subtle" />}
      label={label}
      link={link}
      unresolved={unresolved}
    />
  );
};

const chipOf = (url: string, base: LinkBase | null, label: ReactNode) => {
  const target = referenceTargetOf(url, base);
  switch (target?._tag) {
    case "Entry":
      return <EntryChip entry={target.ref} label={label} />;
    case "Path":
      return <PathChip base={target.base} path={target.path} label={label} />;
    case "Chat":
      return <ChatChip id={target.id} label={label} />;
  }
};

export const referenceLinks = (base: LinkBase | null) => ({
  recognizes: (url: string) => referenceTargetOf(url, base) !== undefined,
  render: (({ url, label }) => chipOf(url, base, label)) satisfies RenderLink,
});

export const renderReference = referenceLinks(null).render;
