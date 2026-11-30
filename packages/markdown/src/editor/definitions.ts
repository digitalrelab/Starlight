import { syntaxTree } from "@codemirror/language";
import { type EditorState, RangeSet, RangeValue, StateField, type Text } from "@codemirror/state";
import { referenceKey } from "@starlight/markdown-syntax";

const MAX_LABEL_LENGTH = 999;
const LABEL = new RegExp(String.raw`(?<!\\)\[((?:\\.|[^\\[\]]){1,${MAX_LABEL_LENGTH}})\]:`, "gs");
const LABEL_REACH = String.raw`\[]:`.length + String.raw`\x`.length * MAX_LABEL_LENGTH;

class Label extends RangeValue {
  constructor(readonly key: string) {
    super();
  }
}

const labelsTouching = (doc: Text, from: number, to: number) => {
  const start = Math.max(0, from - LABEL_REACH);
  return [...doc.sliceString(start, to + LABEL_REACH).matchAll(LABEL)]
    .map(({ 0: { length }, 1: label = "", index }) =>
      new Label(referenceKey(label)).range(start + index, start + index + length),
    )
    .filter((label) => label.from <= to && label.to >= from);
};

export const definitionLabels = StateField.define<RangeSet<Label>>({
  create: ({ doc }) => RangeSet.of(labelsTouching(doc, 0, doc.length)),
  update: (labels, { changes, docChanged, newDoc }) => {
    if (!docChanged) return labels;
    let start = newDoc.length;
    let end = 0;
    changes.iterChangedRanges((_fromA, _toA, from, to) => {
      start = Math.min(start, from);
      end = Math.max(end, to);
    });
    return labels.map(changes).update({
      filterFrom: start,
      filterTo: end,
      filter: () => false,
      add: labelsTouching(newDoc, start, end),
    });
  },
});

const isDefinition = (state: EditorState, colon: number) => {
  const tree = syntaxTree(state);
  if (colon >= tree.length) return true;
  const mark = tree.resolve(colon, 1);
  return mark.name === "LinkMark" && mark.parent?.name === "LinkReference";
};

export const isDefined = (state: EditorState, key: string) => {
  for (const label = state.field(definitionLabels).iter(); label.value; label.next())
    if (label.value.key === key && isDefinition(state, label.to - 1)) return true;
  return false;
};
