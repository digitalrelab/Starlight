import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  Cancel01Icon,
  Search01Icon,
} from "@hugeicons-pro/core-stroke-rounded";
import { type Finding, type FindStore, finding, type Tally } from "@starlight/editor/find";
import { Icon, IconButton } from "@starlight/ui";
import { type MouseEvent, useDeferredValue, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

const keepFocus = (event: MouseEvent) => event.preventDefault();

const statusOf = ({ total, current, capped }: Tally) => {
  if (total === 0) return "No results";
  if (capped) return `${total}+ results`;
  return current === undefined ? `${total} results` : `${current} of ${total}`;
};

const FindBar = ({ finding }: { readonly finding: Finding }) => {
  const counted = useDeferredValue(finding);
  const tally = counted.tally();
  return (
    <div className="flex h-9 items-center gap-1 rounded-lg bg-surface-overlay pr-1 pl-2.5 shadow-overlay">
      <Icon icon={Search01Icon} className="text-subtlest" />
      <input
        main-field="true"
        autoFocus
        value={finding.text}
        placeholder="Find"
        aria-label="Find in document"
        spellCheck={false}
        onChange={(event) => finding.find(event.currentTarget.value)}
        onFocus={(event) => event.currentTarget.select()}
        onKeyDown={(event) => {
          if (finding.handleKey(event.nativeEvent)) event.preventDefault();
        }}
        className="w-44 bg-transparent pl-1 text-sm outline-none placeholder:text-subtlest"
      />
      <span aria-live="polite" className="min-w-16 text-right text-xs text-subtlest tabular-nums">
        {finding.text === "" ? null : statusOf(tally)}
      </span>
      <IconButton
        size="sm"
        icon={ArrowUp01Icon}
        label="Previous result"
        shortcut={["Shift", "Meta", "G"]}
        disabled={tally.total === 0}
        onMouseDown={keepFocus}
        onClick={finding.previous}
      />
      <IconButton
        size="sm"
        icon={ArrowDown01Icon}
        label="Next result"
        shortcut={["Meta", "G"]}
        disabled={tally.total === 0}
        onMouseDown={keepFocus}
        onClick={finding.next}
      />
      <IconButton size="sm" icon={Cancel01Icon} label="Close" shortcut={["Escape"]} onClick={finding.close} />
    </div>
  );
};

const FindPortal = ({ store }: { readonly store: FindStore }) => {
  const active = useSyncExternalStore(store.subscribe, store.get);
  return active && createPortal(<FindBar finding={active} />, active.panel);
};

export const useFind = () => {
  const [{ extension, store }] = useState(finding);
  return { extension, element: <FindPortal store={store} /> };
};
