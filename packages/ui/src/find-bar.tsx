import { ChevronDownIcon, ChevronUpIcon, Icon, SearchIcon, XIcon } from "@starlight/icons";
import { MOD_KEY } from "@starlight/keyboard";
import { type KeyboardEvent, type MouseEvent, type RefObject, useEffect, useRef } from "react";
import { useEscape } from "./escape.ts";
import { useFullscreenElement } from "./fullscreen.ts";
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

const SHOW_SHORTCUT = [MOD_KEY, "F"];
const NEXT_SHORTCUT = [MOD_KEY, "G"];
const PREVIOUS_SHORTCUT = ["Shift", MOD_KEY, "G"];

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
  readonly label?: string;
}

export const FindBar = ({ finding, label = "Find in document" }: FindBarProps) => {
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

  useEscape(open && !isCovered ? finding.close : undefined);

  useEffect(() => {
    if (open) focus(input);
  }, [open]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      finding.close();
      return;
    }
    if (event.key !== "Enter") return;
    if (event.shiftKey) finding.previous();
    else finding.next();
  };

  return (
    <div className="pointer-events-none sticky top-0 z-10 h-0">
      <div
        inert={!open}
        data-closed={open ? undefined : ""}
        className="pointer-events-auto absolute top-3 right-4 flex h-9 max-w-[calc(100%-2rem)] items-center gap-1 rounded-lg bg-surface-overlay pr-1 pl-2.5 shadow-overlay transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] data-closed:-translate-y-[calc(100%+4rem)]"
      >
        <Icon icon={SearchIcon} className="text-subtlest" />
        <input
          ref={input}
          value={finding.text}
          placeholder="Find"
          aria-label={label}
          spellCheck={false}
          onChange={(event) => finding.find(event.currentTarget.value)}
          onKeyDown={onKeyDown}
          className="w-44 min-w-0 bg-transparent pl-1 text-sm outline-none placeholder:text-subtlest"
        />
        <span aria-live="polite" className="min-w-16 shrink-0 text-right text-xs text-subtlest tabular-nums">
          {statusOf(finding.tally)}
        </span>
        <IconButton
          size="sm"
          icon={ChevronUpIcon}
          label="Previous result"
          shortcut={PREVIOUS_SHORTCUT}
          disabled={empty}
          onMouseDown={keepFocus}
          onClick={finding.previous}
        />
        <IconButton
          size="sm"
          icon={ChevronDownIcon}
          label="Next result"
          shortcut={NEXT_SHORTCUT}
          disabled={empty}
          onMouseDown={keepFocus}
          onClick={finding.next}
        />
        <IconButton size="sm" icon={XIcon} label="Close" shortcut={["Escape"]} onClick={finding.close} />
      </div>
    </div>
  );
};
