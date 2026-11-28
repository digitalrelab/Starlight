import { type Entry, type EntryRef, entryKey } from "@starlight/client";
import { Card } from "@starlight/ui";
import type { ReactNode } from "react";
import { useDirectoryMedia } from "#renderer/features/browser/directory-media.ts";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { formatSize } from "#renderer/lib/format.ts";

const LIMIT = 3;
const ROW_HEIGHT = 44;
const THUMBNAIL_SIZE = 28;

const positionFormat = new Intl.NumberFormat();

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly directoryName: string;
  readonly files: ReadonlyArray<Entry>;
  readonly index: number;
  readonly pager: ReactNode;
  readonly onShow: (file: EntryRef) => void;
}

export const UpNext = ({ projectId, directory, directoryName, files, index, pager, onShow }: Props) => {
  const media = useDirectoryMedia(projectId, directory);
  const upcoming = files.slice(index + 1, index + 1 + LIMIT);
  return (
    <Card render={<section />} className="flex shrink-0 flex-col gap-1 p-1.5">
      <header className="flex items-center gap-2 pl-1.5">
        <h2 className="mr-auto text-subtle">Up next</h2>
        <span className="text-xs text-subtlest tabular-nums">
          {positionFormat.format(index + 1)} of {positionFormat.format(files.length)}
        </span>
        <div className="flex">{pager}</div>
      </header>
      <div className="flex flex-col" style={{ minHeight: LIMIT * ROW_HEIGHT }}>
        {upcoming.length > 0 ? (
          <ol className="flex flex-col">
            {upcoming.map((entry) => {
              const key = entryKey(entry.ref);
              return (
                <li key={key}>
                  <button
                    type="button"
                    title={entry.name}
                    className="flex w-full cursor-interactive items-center gap-2.5 rounded-md px-1.5 text-left focus-ring highlighted:bg-neutral-subtle-hovered"
                    style={{ height: ROW_HEIGHT }}
                    onClick={() => onShow(entry.ref)}
                  >
                    <EntryIcon
                      kind={itemKindOf(entry)}
                      token={media?.get(key)?.token ?? null}
                      size={THUMBNAIL_SIZE}
                    />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate">{entry.name}</span>
                      <span className="text-xs text-subtle">{formatSize(entry.size)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="m-auto truncate px-3 text-subtlest">End of {directoryName}</p>
        )}
      </div>
    </Card>
  );
};
