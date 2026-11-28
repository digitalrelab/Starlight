import { type Entry, type EntryRef, entryKey } from "@starlight/client";
import { Card, cn } from "@starlight/ui";
import { useDirectoryMedia } from "#renderer/features/files/directory-media.ts";
import { EntryName } from "#renderer/features/files/entry-name.tsx";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { formatNumber } from "#renderer/lib/format.ts";
import { Pager } from "./pager.tsx";

const WINDOW = 5;
const ICON_SIZE = 20;
const ROW = "flex h-8 w-full items-center gap-2 rounded-md px-1.5 text-left";

const windowAround = (files: ReadonlyArray<Entry>, index: number) => {
  const start = Math.max(0, Math.min(index - Math.floor(WINDOW / 2), files.length - WINDOW));
  return files.slice(start, start + WINDOW);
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
  return (
    <Card render={<nav aria-label={directoryName} />} className="flex shrink-0 flex-col gap-1 p-1.5">
      <header className="flex items-center gap-2 pl-1.5">
        <h2 className="mr-auto truncate text-subtle">{directoryName}</h2>
        <span className="shrink-0 text-xs text-subtlest tabular-nums">
          {formatNumber(index + 1)} of {formatNumber(files.length)}
        </span>
        <div className="flex shrink-0">
          <Pager onPrevious={onPrevious} onNext={onNext} size="sm" />
        </div>
      </header>
      <ol className="flex flex-col">
        {windowAround(files, index).map((entry) => {
          const key = entryKey(entry.ref);
          const content = (
            <>
              <EntryIcon kind={itemKindOf(entry)} token={media?.get(key)?.token ?? null} size={ICON_SIZE} />
              <EntryName name={entry.name} />
            </>
          );
          return (
            <li key={key} title={entry.name}>
              {entry === current ? (
                <div aria-current="true" className={cn(ROW, "bg-neutral")}>
                  {content}
                </div>
              ) : (
                <button
                  type="button"
                  className={cn(ROW, "focus-ring highlighted:bg-neutral-subtle-hovered")}
                  onPointerEnter={() => onIntent(entry)}
                  onFocus={() => onIntent(entry)}
                  onClick={() => onShow(entry.ref)}
                >
                  {content}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </Card>
  );
};
