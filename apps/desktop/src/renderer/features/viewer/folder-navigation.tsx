import { type Entry, type EntryRef, entryKey } from "@starlight/client";
import { cn, ListTooltip, PanelCard, rowStyle } from "@starlight/ui";
import { type KeyboardEvent, useId } from "react";
import type { MediaByFile } from "#renderer/features/files/directory-media.ts";
import { EntryName } from "#renderer/features/files/entry-name.tsx";
import { UnsavedMark } from "#renderer/features/files/unsaved-mark.tsx";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { formatNumber, formatTotal } from "#renderer/lib/format.ts";
import { listTarget, verticalStep } from "#renderer/lib/list-keys.ts";
import { definePanel, usePanel } from "#renderer/lib/panel.ts";
import { Pager, type PagerActions } from "./pager.tsx";

const navigationPanel = definePanel("viewer.navigation");

const WINDOW = 5;
const ICON_SIZE = 20;

const windowAround = (files: ReadonlyArray<Entry>, index: number) => {
  const start = Math.max(0, Math.min(index - Math.floor(WINDOW / 2), files.length - WINDOW));
  return files.slice(start, start + WINDOW);
};

interface Props extends PagerActions {
  readonly name: string;
  readonly files: ReadonlyArray<Entry>;
  readonly hasMore: boolean;
  readonly media: MediaByFile | undefined;
  readonly index: number;
  readonly onShow: (file: EntryRef) => void;
  readonly onIntent: (file: Entry) => void;
}

export const FolderNavigation = ({
  name,
  files,
  hasMore,
  media,
  index,
  onPrevious,
  onNext,
  onShow,
  onIntent,
}: Props) => {
  const current = files[index];
  const currentId = useId();
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = listTarget(event.key, index, files.length - 1, verticalStep);
    if (target === undefined) return;
    event.preventDefault();
    const file = files[target];
    if (file && target !== index) onShow(file.ref);
  };
  return (
    <PanelCard
      title={name}
      {...usePanel(navigationPanel)}
      aside={
        <>
          <span className="text-xs text-subtlest tabular-nums">
            {formatNumber(index + 1)} of {formatTotal(files.length, hasMore)}
          </span>
          <div className="flex">
            <Pager onPrevious={onPrevious} onNext={onNext} size="sm" />
          </div>
        </>
      }
    >
      <ListTooltip onlyWhenCutOff>
        <ol
          role="listbox"
          tabIndex={0}
          aria-label={name}
          aria-activedescendant={currentId}
          className="flex flex-col gap-0.5 rounded-md focus-visible:ring-inset focus-ring"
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
                data-tooltip={entry.name}
                className={cn(
                  rowStyle(),
                  selected ? "bg-selected text-selected" : "hover:bg-neutral-subtle-hovered",
                )}
                onPointerEnter={selected ? undefined : () => onIntent(entry)}
                onClick={selected ? undefined : () => onShow(entry.ref)}
              >
                <EntryIcon
                  kind={itemKindOf(entry)}
                  token={media?.get(entry.fileId)?.token ?? null}
                  size={ICON_SIZE}
                />
                <EntryName entry={entry} />
                <UnsavedMark entry={entry} />
              </li>
            );
          })}
        </ol>
      </ListTooltip>
    </PanelCard>
  );
};
