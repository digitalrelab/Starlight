import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  Cancel01Icon,
  Search01Icon,
} from "@hugeicons-pro/core-stroke-rounded";
import { type KeyboardEvent, type MouseEvent, type RefObject, useEffect, useRef } from "react";
import { useEscape } from "./escape.ts";
import { useFullscreenElement } from "./fullscreen.ts";
import { Icon } from "./icon.tsx";
import { IconButton } from "./icon-button.tsx";
import { useShortcuts } from "./shortcuts.tsx";

export interface Tally {
  readonly total: number;
  readonly current?: number | undefined;
  readonly capped?: boolean;
}

export interface Finding {
  readonly open: boolean;
  readonly text: string;
  readonly tally: Tally | undefined;
  readonly show: () => void;
  readonly find: (text: string) => void;
  readonly next: () => void;
  readonly previous: () => void;
  readonly close: () => void;
}

const SHOW_SHORTCUT = ["Meta", "F"];
const NEXT_SHORTCUT = ["Meta", "G"];
const PREVIOUS_SHORTCUT = ["Shift", "Meta", "G"];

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
  const { open } = finding;
  const empty = finding.tally?.total === 0;
  const isCovered = useFullscreenElement() !== undefined;

  const show = () => {
    finding.show();
    focus(input);
  };

  useShortcuts(
    isCovered
      ? []
      : [
          { shortcut: SHOW_SHORTCUT, run: show },
          { shortcut: NEXT_SHORTCUT, run: finding.next },
          { shortcut: PREVIOUS_SHORTCUT, run: finding.previous },
        ],
  );

  useEscape(open ? finding.close : undefined);

  useEffect(() => {
    if (open) focus(input);
  }, [open]);

  const stepOnEnter = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    if (event.shiftKey) finding.previous();
    else finding.next();
  };

  return (
    <div className="pointer-events-none sticky top-0 z-10 h-0">
      <div
        inert={!open}
        data-closed={open ? undefined : ""}
        className="pointer-events-auto absolute top-3 right-4 flex h-9 items-center gap-1 rounded-lg bg-surface-overlay pr-1 pl-2.5 shadow-overlay transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] data-closed:-translate-y-[calc(100%+4rem)]"
      >
        <Icon icon={Search01Icon} className="text-subtlest" />
        <input
          ref={input}
          value={finding.text}
          placeholder="Find"
          aria-label="Find in document"
          spellCheck={false}
          onChange={(event) => finding.find(event.currentTarget.value)}
          onKeyDown={stepOnEnter}
          className="w-44 bg-transparent pl-1 text-sm outline-none placeholder:text-subtlest"
        />
        <span aria-live="polite" className="min-w-16 text-right text-xs text-subtlest tabular-nums">
          {statusOf(finding.tally)}
        </span>
        <IconButton
          size="sm"
          icon={ArrowUp01Icon}
          label="Previous result"
          shortcut={PREVIOUS_SHORTCUT}
          disabled={empty}
          onMouseDown={keepFocus}
          onClick={finding.previous}
        />
        <IconButton
          size="sm"
          icon={ArrowDown01Icon}
          label="Next result"
          shortcut={NEXT_SHORTCUT}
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
