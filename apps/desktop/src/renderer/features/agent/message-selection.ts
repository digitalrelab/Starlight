import { replaceImageReferences } from "@starlight/client";
import { markdownIn, rangeWithin } from "@starlight/markdown";
import { MESSAGE_TEXT } from "./message-text.ts";

const MESSAGE_TEXTS = `.${MESSAGE_TEXT}`;

type SelectionEnds = Pick<Selection, "anchorNode" | "anchorOffset" | "focusNode" | "focusOffset">;

const readSelection = () => {
  const selection = document.getSelection();
  return selection?.isCollapsed ? null : selection;
};

export const selectionIn = (container: Element) => {
  const selection = readSelection();
  return selection && container.contains(selection.anchorNode) ? selection : null;
};

export const readSelectionEnds = (): SelectionEnds | null => {
  const selection = readSelection();
  if (!selection) return null;
  const { anchorNode, anchorOffset, focusNode, focusOffset } = selection;
  return { anchorNode, anchorOffset, focusNode, focusOffset };
};

export const sameEnds = (a: SelectionEnds | null, b: SelectionEnds | null) =>
  a?.anchorNode === b?.anchorNode &&
  a?.anchorOffset === b?.anchorOffset &&
  a?.focusNode === b?.focusNode &&
  a?.focusOffset === b?.focusOffset;

export interface MessageSelection {
  readonly selection: Selection;
  readonly ranges: ReadonlyArray<Range>;
}

export const readMessageSelection = (transcript: Element): MessageSelection | null => {
  const selection = selectionIn(transcript);
  if (!selection) return null;
  const selected = selection.getRangeAt(0);
  const ranges = Array.from(transcript.querySelectorAll(MESSAGE_TEXTS), (text) =>
    rangeWithin(selected, text),
  ).filter((range) => range.toString().trim() !== "");
  return ranges.length > 0 ? { selection, ranges } : null;
};

export const surroundsMessages = (element: Element) => element.querySelector(MESSAGE_TEXTS) !== null;

export const endOfSelection = ({ selection, ranges }: MessageSelection) => {
  const backward = selection.direction === "backward";
  const range = backward ? ranges[0] : ranges.at(-1);
  const lines = [...(range?.getClientRects() ?? [])].filter(({ width }) => width > 0);
  const line = backward ? lines[0] : lines.at(-1);
  return line && { line, backward };
};

export const takeMessageSelection = (transcript: Element) => {
  const selected = readMessageSelection(transcript);
  if (!selected) return null;
  const { selection, ranges } = selected;
  const [title = ""] = selection.toString().trim().split("\n", 1);
  const parts = ranges.map(markdownIn).filter((part) => part !== "");
  const text = replaceImageReferences(parts.join("\n\n"), (_, label) => label);
  selection.removeAllRanges();
  return text === "" ? null : { title, text };
};
