import type { EntryRef, LinkBase } from "@starlight/client";
import { ChatBubbleIcon, ExternalLinkIcon, Icon, PencilSquareIcon, TrashIcon } from "@starlight/icons";
import type { ActiveMention } from "@starlight/markdown/editor";
import { type ReadableStore, useStore } from "@starlight/store";
import { IconButton } from "@starlight/ui";
import type { ReactNode } from "react";
import { EditorPopup } from "#renderer/features/editor/editor-popup.tsx";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { formatCalendarDay } from "#renderer/lib/format.ts";
import { referenceTargetOf } from "./reference-target.ts";
import { useChatReference, useEntryReference, usePathReference } from "./use-reference.ts";

export const CARD_ICON_SIZE = 20;
const OPEN_SHORTCUT = ["Enter"];
const REMOVE_SHORTCUT = ["Backspace"];

interface CardProps {
  readonly mention: ActiveMention;
}

interface CardBodyProps extends CardProps {
  readonly icon: ReactNode;
  readonly name: string;
  readonly detail: string | undefined;
  readonly openLabel?: string | undefined;
}

export const CardBody = ({ mention, icon, name, detail, openLabel }: CardBodyProps) => (
  <EditorPopup
    popup={mention}
    role="group"
    aria-label={name}
    className="flex items-center gap-2.5 p-2 text-default select-none motion-reduce:transition-none starting:scale-95 starting:opacity-0"
    onMouseDown={(event) => event.preventDefault()}
  >
    <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-neutral text-subtle">
      {icon}
    </span>
    <div className="min-w-0 flex-1">
      <div className="truncate font-medium">{name}</div>
      {detail ? <div className="truncate text-sm text-subtle">{detail}</div> : null}
    </div>
    <div className="flex shrink-0">
      {openLabel ? (
        <IconButton
          icon={ExternalLinkIcon}
          label={openLabel}
          shortcut={OPEN_SHORTCUT}
          onClick={mention.open}
        />
      ) : null}
      <IconButton icon={PencilSquareIcon} label="Edit as text" onClick={mention.editText} />
      <IconButton icon={TrashIcon} label="Remove" shortcut={REMOVE_SHORTCUT} onClick={mention.remove} />
    </div>
  </EditorPopup>
);

const EntryCard = ({ entry, ...props }: CardProps & { readonly entry: EntryRef }) => {
  const { located, icon, link, unresolved } = useEntryReference(entry);
  const folder = located?.trail.at(-1)?.name;
  const edited = located && `Edited ${formatCalendarDay(located.entry.modifiedAt)}`;
  return (
    <CardBody
      {...props}
      icon={<EntryIcon {...icon} size={CARD_ICON_SIZE} />}
      name={located?.entry.name ?? props.mention.link.label}
      detail={unresolved ?? [folder, edited].filter(Boolean).join(" · ")}
      openLabel={link && (located?.entry.kind === "directory" ? "Open folder" : "Open file")}
    />
  );
};

interface PathCardProps extends CardProps {
  readonly base: LinkBase;
  readonly path: string;
}

const PathCard = ({ base, path, ...props }: PathCardProps) => {
  const { entry, unresolved } = usePathReference(base, path);
  return entry ? (
    <EntryCard {...props} entry={entry} />
  ) : (
    <CardBody
      {...props}
      icon={<EntryIcon kind="other" token={null} size={CARD_ICON_SIZE} />}
      name={props.mention.link.label}
      detail={unresolved}
    />
  );
};

const ChatCard = ({ id, ...props }: CardProps & { readonly id: string }) => {
  const { chat, link, unresolved } = useChatReference(id);
  return (
    <CardBody
      {...props}
      icon={<Icon icon={ChatBubbleIcon} size={CARD_ICON_SIZE} />}
      name={chat?.title ?? props.mention.link.label}
      detail={unresolved ?? (chat && `Chat · ${formatCalendarDay(chat.updatedAt)}`)}
      openLabel={link && "Open chat"}
    />
  );
};

const cardOf = (props: CardProps, base: LinkBase | null) => {
  const target = referenceTargetOf(props.mention.link.url, base);
  switch (target?._tag) {
    case "Entry":
      return <EntryCard {...props} entry={target.ref} />;
    case "Path":
      return <PathCard {...props} base={target.base} path={target.path} />;
    case "Chat":
      return <ChatCard {...props} id={target.id} />;
  }
};

interface Props {
  readonly store: ReadableStore<ActiveMention | null>;
  readonly base: LinkBase | null;
}

export const MentionCard = ({ store, base }: Props) => {
  const mention = useStore(store);
  return mention && cardOf({ mention }, base);
};
