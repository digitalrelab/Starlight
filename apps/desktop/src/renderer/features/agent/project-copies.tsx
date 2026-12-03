import { FolderOpenIcon, TrashIcon } from "@starlight/icons";
import { type Chat, copyIdOf, entryKey, shortBranchName, type WorktreeFolder } from "@starlight/client";
import { Button, cn, Collapsible, IconButton, Item } from "@starlight/ui";
import { useQueries, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { useShowCopyFolder } from "#renderer/features/worktrees/use-show-copy.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { SHOW_IN_FILE_MANAGER } from "#renderer/lib/file-manager.tsx";
import { formatCount, formatNumber, formatSize } from "#renderer/lib/format.ts";
import { useConfirmDeleteChats } from "./delete-chats.tsx";

const INITIAL_COUNT = 3;
const MEASURING = "Measuring…";
const UNKNOWN_SIZE = "Size unavailable";

type Size = number | null | undefined;

interface Copy {
  readonly folder: WorktreeFolder;
  readonly chat: Chat | undefined;
  readonly size: Size;
}

const useCopies = (): ReadonlyArray<Copy> => {
  const { queries } = useStarlight();
  const { data: folders = [] } = useQuery(queries.worktreeFolders());
  const { data: chats } = useQuery(queries.chats());
  const sizes = useQueries({ queries: folders.map(({ ref }) => queries.worktreeFolderSize(ref)) });
  if (!chats) return [];

  const chatsByCopy = new Map(chats.map((chat) => [copyIdOf(chat), chat]));
  return folders
    .map((folder, index) => {
      const result = sizes[index];
      return {
        folder,
        chat: folder.copyId === null ? undefined : chatsByCopy.get(folder.copyId),
        size: result?.isError ? null : result?.data,
      };
    })
    .toSorted((a, b) => (b.size ?? -1) - (a.size ?? -1));
};

const summaryOf = (copies: ReadonlyArray<Copy>) => {
  const linked = copies.filter(({ chat }) => chat).length;
  const unlinked = copies.length - linked;
  if (unlinked === 0) return `Separate copies for ${formatCount(linked, "chat")}, not counted above`;
  if (linked === 0) return `${formatNumber(unlinked)} without a chat, not counted above`;
  return `${formatNumber(linked)} with a chat, ${formatNumber(unlinked)} without, not counted above`;
};

const formatCopySize = (size: Size) => {
  if (size === undefined) return MEASURING;
  return size === null ? UNKNOWN_SIZE : formatSize(size);
};

const formatTotalSize = (copies: ReadonlyArray<Copy>) => {
  const known = copies.flatMap(({ size }) => (typeof size === "number" ? [size] : []));
  if (known.length === 0) return UNKNOWN_SIZE;
  const total = formatSize(known.reduce((sum, size) => sum + size, 0));
  return known.length < copies.length ? `At least ${total}` : `About ${total}`;
};

const labelOf = ({ name, branch }: WorktreeFolder, chat: Chat | undefined) => {
  if (chat) return { title: chat.title, detail: name };
  if (branch === null) return { title: name, detail: "No chat" };
  return { title: shortBranchName(branch), detail: `${name} · No chat` };
};

const CopyItem = ({ copy: { folder, chat, size } }: { readonly copy: Copy }) => {
  const confirmDelete = useConfirmDeleteChats();
  const showFolder = useShowCopyFolder();
  const { title, detail } = labelOf(folder, chat);
  const action = chat
    ? {
        icon: TrashIcon,
        label: "Delete chat",
        onClick: () => confirmDelete({ title: chat.title, chatIds: [chat.id], draftIds: [] }),
      }
    : { icon: FolderOpenIcon, label: SHOW_IN_FILE_MANAGER, onClick: () => showFolder(folder.ref) };

  return (
    <div
      className={cn(
        "group/copy relative isolate px-4",
        chat && "transition-colors hover:bg-neutral-subtle-hovered",
      )}
    >
      {chat && (
        <Link
          {...chatLink(chat)}
          aria-label={`Open ${chat.title}`}
          className="absolute inset-0 -z-10 cursor-interactive focus-visible:ring-inset focus-ring"
        />
      )}
      <Item.Root compact className="pointer-events-none gap-2 border-t border-default">
        <span className="mr-auto flex min-w-0 items-baseline gap-2">
          <span className="truncate">{title}</span>
          <span className="shrink-0 text-sm text-subtle">{detail}</span>
        </span>
        <span className="shrink-0 text-subtle tabular-nums">{formatCopySize(size)}</span>
        <IconButton
          size="sm"
          className="pointer-events-auto opacity-0 transition-opacity group-hover/copy:opacity-100 group-has-focus-visible/copy:opacity-100"
          {...action}
        />
      </Item.Root>
    </div>
  );
};

export const ProjectCopies = () => {
  const copies = useCopies();
  const [open, setOpen] = useState(false);
  const [showsAll, setShowsAll] = useState(false);
  if (copies.length === 0) return null;

  const measuring = copies.some(({ size }) => size === undefined);
  const locked = measuring && !open;
  const shown = showsAll ? copies : copies.slice(0, INITIAL_COUNT);
  const hiddenCount = copies.length - shown.length;

  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (next) setShowsAll(false);
  };

  return (
    <Item.List>
      <Collapsible.Root open={open} onOpenChange={changeOpen} className="-mx-4">
        <Item.Trigger disabled={locked}>
          <Item.Content>
            <Item.Title>Project copies</Item.Title>
            <Item.Description>{summaryOf(copies)}</Item.Description>
          </Item.Content>
          <span className="flex shrink-0 items-center gap-2 text-subtle tabular-nums">
            {measuring ? MEASURING : formatTotalSize(copies)}
            <span className={cn("flex size-6 items-center justify-center", locked && "invisible")}>
              <Collapsible.Indicator />
            </span>
          </span>
        </Item.Trigger>
        <Collapsible.Panel>
          {shown.map((copy) => (
            <CopyItem key={entryKey(copy.folder.ref)} copy={copy} />
          ))}
          {hiddenCount > 0 && (
            <div className="mx-4 border-t border-default py-2">
              <Button className="-mx-2.5 text-subtle" onClick={() => setShowsAll(true)}>
                Show {formatNumber(hiddenCount)} more
              </Button>
            </div>
          )}
        </Collapsible.Panel>
      </Collapsible.Root>
    </Item.List>
  );
};
