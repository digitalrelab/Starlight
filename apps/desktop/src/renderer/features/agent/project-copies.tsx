import { Delete02Icon, FolderOpenIcon } from "@hugeicons-pro/core-stroke-rounded";
import { type Chat, copyIdOf, shortBranchName, type WorktreeFolder } from "@starlight/client";
import { Button, cn, Collapsible, IconButton, Item } from "@starlight/ui";
import { useQueries, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { useShowCopyFolder } from "#renderer/features/worktrees/use-show-copy.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { SHOW_IN_FILE_MANAGER } from "#renderer/lib/file-manager.ts";
import { formatCount, formatNumber, formatSize } from "#renderer/lib/format.ts";
import { useConfirmDeleteChats } from "./delete-chats.tsx";

const COLLAPSED_COUNT = 3;
const MEASURING = "Measuring…";
const UNKNOWN_SIZE = "Size unavailable";

type Size = number | null | undefined;

interface Copy {
  readonly folder: WorktreeFolder;
  readonly chat: Chat | null;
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
    .flatMap((folder, index): ReadonlyArray<Copy> => {
      const result = sizes[index];
      const size = result?.isError ? null : result?.data;
      if (folder.copyId === null) return [{ folder, chat: null, size }];
      const chat = chatsByCopy.get(folder.copyId);
      return chat ? [{ folder, chat, size }] : [];
    })
    .toSorted((a, b) => (b.size ?? -1) - (a.size ?? -1));
};

const summaryOf = (copies: ReadonlyArray<Copy>) => {
  const linked = copies.filter(({ chat }) => chat).length;
  const unlinked = copies.length - linked;
  if (unlinked === 0) return `Separate copies for ${formatCount(linked, "chat")}, not counted above`;
  if (linked === 0) return `${formatNumber(unlinked)} without a chat, not counted above`;
  return `${formatNumber(linked)} for chats, ${formatNumber(unlinked)} without a chat, not counted above`;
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

interface CopyRowProps {
  readonly size: Size;
  readonly action: ReactNode;
  readonly children: ReactNode;
}

const CopyRow = ({ size, action, children }: CopyRowProps) => (
  <Item.Root compact className="group/copy gap-2 border-t border-default">
    {children}
    <span className="shrink-0 text-subtle tabular-nums">{formatCopySize(size)}</span>
    <span className="flex opacity-0 transition-opacity group-hover/copy:opacity-100 group-has-focus-visible/copy:opacity-100">
      {action}
    </span>
  </Item.Root>
);

interface CopyNameProps {
  readonly title: string;
  readonly detail: string;
}

const CopyName = ({ title, detail }: CopyNameProps) => (
  <>
    <span className="truncate">{title}</span>
    <span className="shrink-0 text-sm text-subtle">{detail}</span>
  </>
);

const nameStyle = "mr-auto flex min-w-0 items-baseline gap-2";

const CopyItem = ({ copy: { folder, chat, size } }: { readonly copy: Copy }) => {
  const confirmDelete = useConfirmDeleteChats();
  const showFolder = useShowCopyFolder();

  if (chat) {
    const { id, title } = chat;
    return (
      <CopyRow
        size={size}
        action={
          <IconButton
            size="sm"
            icon={Delete02Icon}
            label="Delete chat"
            onClick={() => confirmDelete({ title, chatIds: [id], draftIds: [] })}
          />
        }
      >
        <Link {...chatLink(chat)} className={cn(nameStyle, "rounded-sm focus-ring hover:underline")}>
          <CopyName title={title} detail={folder.name} />
        </Link>
      </CopyRow>
    );
  }

  return (
    <CopyRow
      size={size}
      action={
        <IconButton
          size="sm"
          icon={FolderOpenIcon}
          label={SHOW_IN_FILE_MANAGER}
          onClick={() => showFolder(folder.ref)}
        />
      }
    >
      <span className={nameStyle}>
        {folder.branch === null ? (
          <CopyName title={folder.name} detail="No chat" />
        ) : (
          <CopyName title={shortBranchName(folder.branch)} detail={`${folder.name} · No chat`} />
        )}
      </span>
    </CopyRow>
  );
};

export const ProjectCopies = () => {
  const copies = useCopies();
  const [open, setOpen] = useState(false);
  const [showsAll, setShowsAll] = useState(false);
  if (copies.length === 0) return null;

  const measuring = copies.some(({ size }) => size === undefined);
  const locked = measuring && !open;
  const shown = showsAll ? copies : copies.slice(0, COLLAPSED_COUNT);
  const hiddenCount = copies.length - shown.length;

  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (next) setShowsAll(false);
  };

  return (
    <Item.List>
      <Collapsible.Root open={open} onOpenChange={changeOpen} className="-mx-4">
        <Item.Root
          render={<Collapsible.Trigger disabled={locked} />}
          className="w-full px-4 text-left transition-colors focus-visible:ring-inset focus-ring enabled:cursor-interactive enabled:hover:bg-neutral-subtle-hovered"
        >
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
        </Item.Root>
        <Collapsible.Panel>
          <div className="px-4">
            {shown.map((copy) => (
              <CopyItem key={copy.folder.ref.id} copy={copy} />
            ))}
            {hiddenCount > 0 && (
              <div className="border-t border-default py-2">
                <Button className="-mx-2.5 text-subtle" onClick={() => setShowsAll(true)}>
                  Show {formatNumber(hiddenCount)} more
                </Button>
              </div>
            )}
          </div>
        </Collapsible.Panel>
      </Collapsible.Root>
    </Item.List>
  );
};
