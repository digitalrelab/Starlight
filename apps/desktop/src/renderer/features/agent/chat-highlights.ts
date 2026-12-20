import { findPattern } from "@starlight/editor/find";
import { matchRangesIn } from "@starlight/markdown";
import type { Virtualizer } from "@tanstack/react-virtual";
import type { ChatMatch } from "./chat-matches.ts";
import { MESSAGE_TEXT } from "./message-text.ts";

const MATCH = "chat-match";
const CURRENT = "chat-match-current";
const TEXT = `.${MESSAGE_TEXT}`;

type Transcript = Virtualizer<HTMLDivElement, Element>;

const reveal = (transcript: Transcript, range: Range) => {
  const viewport = transcript.scrollElement;
  if (!viewport) return;
  const rect = range.getBoundingClientRect();
  const bounds = viewport.getBoundingClientRect();
  transcript.scrollBy(rect.top + rect.height / 2 - bounds.top - bounds.height / 2);
  const scroller = range.startContainer.parentElement?.closest("pre code, [data-table]");
  if (scroller) {
    const box = scroller.getBoundingClientRect();
    if (rect.left < box.left || rect.right > box.right)
      scroller.scrollLeft += rect.left - box.left + (rect.width - box.width) / 2;
  }
};

export const highlightChat = (list: HTMLElement, transcript: Transcript, query: string) => {
  const pattern = findPattern(query);
  const matches = new Highlight();
  const current = new Highlight();
  current.priority = 1;
  CSS.highlights.set(MATCH, matches);
  CSS.highlights.set(CURRENT, current);
  const mounted = new WeakMap<Element, Array<Range>>();
  let selected: ChatMatch | undefined;
  let pending = false;

  const refresh = (root: Element) => {
    for (const range of mounted.get(root) ?? []) matches.delete(range);
    if (!list.contains(root)) {
      mounted.delete(root);
      return;
    }
    const ranges = matchRangesIn(root, pattern);
    mounted.set(root, ranges);
    for (const range of ranges) matches.add(range);
  };

  const paint = () => {
    if (!selected) return;
    const row = transcript.elementsCache.get(selected.id);
    current.clear();
    if (!row) return;
    let remaining = selected.occurrence;
    for (const root of row.querySelectorAll(TEXT)) {
      const ranges = mounted.get(root) ?? [];
      const active = ranges[remaining];
      if (active) {
        current.add(active);
        if (pending) reveal(transcript, active);
        pending = false;
        return;
      }
      remaining -= ranges.length;
    }
  };

  const observer = new MutationObserver((changes) => {
    const dirty = new Set<Element>();
    const collect = (node: Node) => {
      if (!(node instanceof Element)) return;
      if (node.matches(TEXT)) dirty.add(node);
      else for (const root of node.querySelectorAll(TEXT)) dirty.add(root);
    };
    for (const { target, addedNodes, removedNodes } of changes) {
      const root = (target instanceof Element ? target : target.parentElement)?.closest(TEXT);
      if (root) dirty.add(root);
      else {
        addedNodes.forEach(collect);
        removedNodes.forEach(collect);
      }
    }
    if (dirty.size === 0) return;
    dirty.forEach(refresh);
    paint();
  });
  list.querySelectorAll(TEXT).forEach(refresh);
  observer.observe(list, { childList: true, characterData: true, subtree: true });

  return {
    show: (match: ChatMatch) => {
      selected = match;
      pending = true;
      paint();
      if (pending) transcript.scrollToIndex(match.index, { align: "center" });
    },
    dispose: () => {
      observer.disconnect();
      CSS.highlights.delete(MATCH);
      CSS.highlights.delete(CURRENT);
    },
  };
};
