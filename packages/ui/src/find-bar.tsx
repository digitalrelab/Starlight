import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  Cancel01Icon,
  Search01Icon,
} from "@hugeicons-pro/core-stroke-rounded";
import { type MouseEvent, type RefObject, useEffect, useRef } from "react";
import { Icon } from "./icon.tsx";
import { IconButton } from "./icon-button.tsx";

export interface Tally {
  readonly total: number;
  readonly current?: number | undefined;
  readonly capped?: boolean;
}

export interface Finding {
  readonly open: boolean;
  readonly focusRequest: number;
  readonly text: string;
  readonly tally: Tally | undefined;
  readonly find: (text: string) => void;
  readonly next: () => void;
  readonly previous: () => void;
  readonly close: () => void;
  readonly handleKey: (event: KeyboardEvent) => boolean;
}

const keepFocus = (event: MouseEvent) => event.preventDefault();

const focus = ({ current }: RefObject<HTMLInputElement | null>) => {
  current?.focus();
  current?.select();
};

const statusOf = (tally: Tally | undefined) => {
  if (!tally) return null;
  if (tally.total === 0) return "No results";
  if (tally.capped) return `${tally.total.toLocaleString()}+ results`;
  return tally.current === undefined ? `${tally.total} results` : `${tally.current} of ${tally.total}`;
};

export interface FindBarProps {
  readonly finding: Finding;
}

export const FindBar = ({ finding }: FindBarProps) => {
  const input = useRef<HTMLInputElement>(null);
  const { open, focusRequest } = finding;
  const empty = finding.tally?.total === 0;

  useEffect(() => {
    if (open && focusRequest > 0) focus(input);
  }, [open, focusRequest]);

  return (
    <div className="pointer-events-none sticky top-0 z-10 h-0">
      <div
        inert={!open}
        data-closed={open ? undefined : ""}
        className="pointer-events-auto absolute top-3 right-4 flex h-9 items-center gap-1 rounded-lg bg-surface-overlay pr-1 pl-2.5 shadow-overlay transition-[translate,opacity] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] data-closed:-translate-y-[calc(100%+1.5rem)] data-closed:opacity-0"
      >
        <Icon icon={Search01Icon} className="text-subtlest" />
        <input
          ref={input}
          value={finding.text}
          placeholder="Find"
          aria-label="Find in document"
          spellCheck={false}
          onChange={(event) => finding.find(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (!finding.handleKey(event.nativeEvent)) return;
            event.preventDefault();
            event.stopPropagation();
          }}
          className="w-44 bg-transparent pl-1 text-sm outline-none placeholder:text-subtlest"
        />
        <span aria-live="polite" className="min-w-16 text-right text-xs text-subtlest tabular-nums">
          {statusOf(finding.tally)}
        </span>
        <IconButton
          size="sm"
          icon={ArrowUp01Icon}
          label="Previous result"
          shortcut={["Shift", "Meta", "G"]}
          disabled={empty}
          onMouseDown={keepFocus}
          onClick={finding.previous}
        />
        <IconButton
          size="sm"
          icon={ArrowDown01Icon}
          label="Next result"
          shortcut={["Meta", "G"]}
          disabled={empty}
          onMouseDown={keepFocus}
          onClick={finding.next}
        />
        <IconButton
          size="sm"
          icon={Cancel01Icon}
          label="Close"
          shortcut={["Escape"]}
          onClick={finding.close}
        />
      </div>
    </div>
  );
};
