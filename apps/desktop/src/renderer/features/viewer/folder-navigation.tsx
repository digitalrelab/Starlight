import { type Entry, type EntryRef, entryKey } from "@starlight/client";
import { cn, PanelCard } from "@starlight/ui";
import { type KeyboardEvent, useId } from "react";
import { useDirectoryMedia } from "#renderer/features/files/directory-media.ts";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { formatNumber } from "#renderer/lib/format.ts";
import { defineStored, oneOf } from "#renderer/lib/storage.ts";
import { useStore } from "#renderer/lib/store.ts";
import { Pager } from "./pager.tsx";

const navigationPreference = defineStored("viewer.navigation", oneOf(["open", "closed"]), "open");

const WINDOW = 5;
const ICON_SIZE = 20;

const windowAround = (files: ReadonlyArray<Entry>, index: number) => {
  const start = Math.max(0, Math.min(index - Math.floor(WINDOW / 2), files.length - WINDOW));
  return files.slice(start, start + WINDOW);
};

const targetOf = (key: string, index: number, last: number) => {
  if (key === "ArrowUp") return Math.max(0, index - 1);
  if (key === "ArrowDown") return Math.min(last, index + 1);
  if (key === "Home") return 0;
  if (key === "End") return last;
  return undefined;
};

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly directoryName: string;
  readonly files: ReadonlyArray<Entry>;
  readonly index: number;
  readonly onPrevious: (() => void) | undefined;
  readonly onNext: (() => void) | undefined;
  readonly onShow: (file: EntryRef) => void;
  readonly onIntent: (file: Entry) => void;
}

export const FolderNavigation = ({
  projectId,
  directory,
  directoryName,
  files,
  index,
  onPrevious,
  onNext,
  onShow,
  onIntent,
}: Props) => {
  const media = useDirectoryMedia(projectId, directory);
  const current = files[index];
  const currentId = useId();
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = targetOf(event.key, index, files.length - 1);
    if (target === undefined) return;
    event.preventDefault();
    const file = files[target];
    if (file && target !== index) onShow(file.ref);
  };
  return (
    <PanelCard
      title={directoryName}
      open={useStore(navigationPreference) === "open"}
      onOpenChange={(open) => navigationPreference.set(open ? "open" : "closed")}
      aside={
        <>
          <span className="text-xs text-subtlest tabular-nums">
            {formatNumber(index + 1)} of {formatNumber(files.length)}
          </span>
          <div className="flex">
            <Pager onPrevious={onPrevious} onNext={onNext} size="sm" />
          </div>
        </>
      }
    >
      <ol
        role="listbox"
        tabIndex={0}
        aria-label={directoryName}
        aria-activedescendant={currentId}
        className="mx-1.5 mb-1.5 flex flex-col gap-0.5 rounded-md focus-ring"
        onKeyDown={onKeyDown}
      >
        {windowAround(files, index).map((entry) => {
          const key = entryKey(entry.ref);
          const selected = entry === current;
          return (
            <li
              key={key}
              id={selected ? currentId : undefined}
              role="option"
              aria-selected={selected}
              title={entry.name}
              className={cn(
                "flex h-8 items-center gap-2 rounded-md px-1.5",
                selected ? "bg-selected text-selected" : "hover:bg-neutral-subtle-hovered",
              )}
              onPointerEnter={selected ? undefined : () => onIntent(entry)}
              onClick={selected ? undefined : () => onShow(entry.ref)}
            >
              <EntryIcon kind={itemKindOf(entry)} token={media?.get(key)?.token ?? null} size={ICON_SIZE} />
              <span className="truncate">{entry.name}</span>
            </li>
          );
        })}
      </ol>
    </PanelCard>
  );
};
