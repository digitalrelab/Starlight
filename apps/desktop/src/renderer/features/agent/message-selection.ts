import { replaceImageReferences } from "@starlight/client";
import { markdownIn, rangeWithin } from "@starlight/markdown";

const MESSAGE_TEXT = ".markdown.chat-text";

type SelectionEnds = Pick<Selection, "anchorNode" | "anchorOffset" | "focusNode" | "focusOffset">;

export const readSelectionEnds = (): SelectionEnds | null => {
  const selection = document.getSelection();
  if (!selection || selection.isCollapsed) return null;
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
  const selection = document.getSelection();
  if (!selection || selection.isCollapsed || !transcript.contains(selection.anchorNode)) return null;
  const selected = selection.getRangeAt(0);
  const ranges = [...transcript.querySelectorAll(MESSAGE_TEXT)]
    .filter((text) => selected.intersectsNode(text))
    .map((text) => rangeWithin(selected, text))
    .filter((range) => range.toString().trim() !== "");
  return ranges.length > 0 ? { selection, ranges } : null;
};

const isBackward = ({
  selection: { anchorNode, anchorOffset, focusNode, focusOffset },
}: MessageSelection) => {
  if (!anchorNode || !focusNode) return false;
  if (anchorNode === focusNode) return focusOffset < anchorOffset;
  const anchor = document.createRange();
  anchor.setStart(anchorNode, anchorOffset);
  return anchor.comparePoint(focusNode, focusOffset) < 0;
};

export const endOfSelection = (selected: MessageSelection) => {
  const backward = isBackward(selected);
  const range = backward ? selected.ranges[0] : selected.ranges.at(-1);
  const lines = [...(range?.getClientRects() ?? [])].filter(({ width }) => width > 0);
  const line = backward ? lines[0] : lines.at(-1);
  return line && { line, backward };
};

export const titleOf = ({ selection }: MessageSelection) =>
  selection.toString().trim().split("\n", 1)[0] ?? "";

export const markdownOf = ({ ranges }: MessageSelection) => {
  const markdown = ranges.map(markdownIn).filter((part) => part !== "");
  return replaceImageReferences(markdown.join("\n\n"), (_, label) => label);
};
