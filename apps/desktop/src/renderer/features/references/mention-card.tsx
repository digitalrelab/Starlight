import { BubbleChatIcon } from "@hugeicons-pro/core-stroke-rounded";
import { type EntryRef, linkTargetOf } from "@starlight/client";
import type { OpenMention } from "@starlight/markdown/editor";
import { type ReadableStore, useStore } from "@starlight/store";
import { Button, cn, Icon, Kbd, listPopup, OpenPopup } from "@starlight/ui";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { formatCalendarDay } from "#renderer/lib/format.ts";
import { useLinkedChat, useLinkedEntry } from "./use-linked-reference.ts";

const ICON_SIZE = 20;
const OPEN_SHORTCUT = ["Meta", "Enter"];

interface CardProps {
  readonly mention: OpenMention;
  readonly onOpen: (url: string) => void;
}

interface DetailsProps extends CardProps {
  readonly icon: ReactNode;
  readonly name: string;
  readonly detail: string | undefined;
  readonly openLabel: string | undefined;
}

const Details = ({ mention, onOpen, icon, name, detail, openLabel }: DetailsProps) => (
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
        <Button
          intent="secondary"
          className="flex-1 justify-center"
          onClick={() => {
            mention.dismiss();
            onOpen(mention.link.url);
          }}
        >
          {openLabel}
          <Kbd shortcut={OPEN_SHORTCUT} />
        </Button>
      ) : null}
      <Button className={cn("justify-center", !openLabel && "flex-1")} onClick={mention.remove}>
        Remove
      </Button>
    </div>
  </div>
);

const EntryDetails = ({ entry, ...props }: CardProps & { readonly entry: EntryRef }) => {
  const { located, link, unresolved } = useLinkedEntry(entry);
  const folder = located?.trail.at(-1)?.name;
  const edited = located && `Edited ${formatCalendarDay(located.entry.modifiedAt)}`;
  return (
    <Details
      {...props}
      icon={
        <EntryIcon
          kind={located ? itemKindOf(located.entry) : "other"}
          token={located?.token ?? null}
          size={ICON_SIZE}
        />
      }
      name={located?.entry.name ?? props.mention.link.label}
      detail={unresolved ?? [folder, edited].filter(Boolean).join(" · ")}
      openLabel={link && (located?.entry.kind === "directory" ? "Open folder" : "Open file")}
    />
  );
};

const ChatDetails = ({ id, ...props }: CardProps & { readonly id: string }) => {
  const { chat, link, unresolved } = useLinkedChat(id);
  return (
    <Details
      {...props}
      icon={<Icon icon={BubbleChatIcon} size={ICON_SIZE} />}
      name={chat?.title ?? props.mention.link.label}
      detail={unresolved ?? (chat && `Chat · ${formatCalendarDay(chat.updatedAt)}`)}
      openLabel={link && "Open chat"}
    />
  );
};

const detailsOf = (props: CardProps) => {
  const target = linkTargetOf(props.mention.link.url);
  switch (target?._tag) {
    case "Entry":
      return <EntryDetails {...props} entry={target.ref} />;
    case "Chat":
      return <ChatDetails {...props} id={target.id} />;
  }
};

interface Props {
  readonly store: ReadableStore<OpenMention | null>;
  readonly onOpen: (url: string) => void;
}

export const MentionCard = ({ store, onOpen }: Props) => {
  const mention = useStore(store);
  const host = mention?.host();
  return mention && host ? createPortal(detailsOf({ mention, onOpen }), host) : null;
};
