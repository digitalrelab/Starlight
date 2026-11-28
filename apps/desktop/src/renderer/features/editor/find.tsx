import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  Cancel01Icon,
  Search01Icon,
} from "@hugeicons-pro/core-stroke-rounded";
import {
  type Finding,
  type FindStore,
  type FocusRequests,
  finding,
  type Tally,
} from "@starlight/editor/find";
import { Icon, IconButton, useFullscreenElement, useShortcuts } from "@starlight/ui";
import { type MouseEvent, type RefObject, useEffect, useRef, useState, useSyncExternalStore } from "react";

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

interface FindBarProps {
  readonly finding: Finding;
  readonly focusRequests: FocusRequests;
}

const FindBar = ({ finding, focusRequests }: FindBarProps) => {
  const input = useRef<HTMLInputElement>(null);
  const { open } = finding;
  const empty = finding.tally?.total === 0;
  const isCovered = useFullscreenElement() !== undefined;

  useShortcuts(
    isCovered
      ? []
      : [
          { shortcut: SHOW_SHORTCUT, run: finding.show },
          { shortcut: NEXT_SHORTCUT, run: open ? finding.next : undefined },
          { shortcut: PREVIOUS_SHORTCUT, run: open ? finding.previous : undefined },
        ],
  );

  useEffect(() => {
    if (open) focus(input);
  }, [open]);

  useEffect(() => focusRequests.subscribe(() => focus(input)), [focusRequests]);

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

interface FindProps {
  readonly store: FindStore;
  readonly focusRequests: FocusRequests;
}

const Find = ({ store, focusRequests }: FindProps) => {
  const current = useSyncExternalStore(store.subscribe, store.get);
  return current && <FindBar finding={current} focusRequests={focusRequests} />;
};

export const useFind = () => {
  const [{ extension, store, focusRequests }] = useState(finding);
  return { extension, element: <Find store={store} focusRequests={focusRequests} /> };
};
