import { BubbleChatIcon } from "@hugeicons-pro/core-stroke-rounded";
import { type EntryRef, linkTargetOf } from "@starlight/client";
import type { ActiveMention } from "@starlight/markdown/editor";
import { type ReadableStore, useStore } from "@starlight/store";
import { Button, cn, Icon, Kbd, listPopup, OpenPopup } from "@starlight/ui";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { formatCalendarDay } from "#renderer/lib/format.ts";
import { useChatReference, useEntryReference } from "./use-reference.ts";

const ICON_SIZE = 20;
const OPEN_SHORTCUT = ["Meta", "Enter"];

interface CardProps {
  readonly mention: ActiveMention;
  readonly onOpen: (url: string) => void;
}

interface CardBodyProps extends CardProps {
  readonly icon: ReactNode;
  readonly name: string;
  readonly detail: string | undefined;
  readonly openLabel: string | undefined;
}

const CardBody = ({ mention, onOpen, icon, name, detail, openLabel }: CardBodyProps) => (
  <div
    role="group"
    aria-label={name}
    className={cn(
      listPopup,
      "flex w-72 flex-col gap-3 p-3 text-default select-none motion-reduce:transition-none starting:scale-95 starting:opacity-0",
    )}
    onMouseDown={(event) => event.preventDefault()}
  >
    <OpenPopup close={mention.dismiss} />
    <div className="flex items-center gap-2.5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-neutral text-subtle">
        {icon}
      </span>
      <div className="min-w-0">
        <div className="truncate font-medium">{name}</div>
        {detail ? <div className="truncate text-sm text-subtle">{detail}</div> : null}
      </div>
    </div>
    <div className="flex gap-1.5">
      {openLabel ? (
        <Button intent="secondary" className="flex-1 justify-center" onClick={() => onOpen(mention.link.url)}>
          {openLabel}
          <Kbd shortcut={OPEN_SHORTCUT} />
        </Button>
      ) : null}
      <Button className="justify-center only:flex-1" onClick={mention.remove}>
        Remove
      </Button>
    </div>
  </div>
);

const EntryCard = ({ entry, ...props }: CardProps & { readonly entry: EntryRef }) => {
  const { located, icon, link, unresolved } = useEntryReference(entry);
  const folder = located?.trail.at(-1)?.name;
  const edited = located && `Edited ${formatCalendarDay(located.entry.modifiedAt)}`;
  return (
    <CardBody
      {...props}
      icon={<EntryIcon {...icon} size={ICON_SIZE} />}
      name={located?.entry.name ?? props.mention.link.label}
      detail={unresolved ?? [folder, edited].filter(Boolean).join(" · ")}
      openLabel={link && (located?.entry.kind === "directory" ? "Open folder" : "Open file")}
    />
  );
};

const ChatCard = ({ id, ...props }: CardProps & { readonly id: string }) => {
  const { chat, link, unresolved } = useChatReference(id);
  return (
    <CardBody
      {...props}
      icon={<Icon icon={BubbleChatIcon} size={ICON_SIZE} />}
      name={chat?.title ?? props.mention.link.label}
      detail={unresolved ?? (chat && `Chat · ${formatCalendarDay(chat.updatedAt)}`)}
      openLabel={link && "Open chat"}
    />
  );
};

const cardOf = (props: CardProps) => {
  const target = linkTargetOf(props.mention.link.url);
  switch (target?._tag) {
    case "Entry":
      return <EntryCard {...props} entry={target.ref} />;
    case "Chat":
      return <ChatCard {...props} id={target.id} />;
  }
};

interface Props {
  readonly store: ReadableStore<ActiveMention | null>;
  readonly onOpen: (url: string) => void;
}

export const MentionCard = ({ store, onOpen }: Props) => {
  const mention = useStore(store);
  const host = mention?.host();
  return mention && host ? createPortal(cardOf({ mention, onOpen }), host) : null;
};
