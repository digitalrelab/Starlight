import { syntaxTree } from "@codemirror/language";
import { type EditorState, RangeSet, RangeValue, StateField, type Text } from "@codemirror/state";
import { referenceKey } from "@starlight/markdown-syntax";

const LABEL = /(?<!\\)\[((?:\\.|[^\\[\]]){1,999})\]:/gs;
const MAX_LABEL = 2 * 999 + "[]:".length;

class Label extends RangeValue {
  constructor(readonly key: string) {
    super();
  }

  override eq(other: Label) {
    return other.key === this.key;
  }
}

const labelsTouching = (doc: Text, from: number, to: number) => {
  const start = Math.max(0, from - MAX_LABEL);
  return [...doc.sliceString(start, to + MAX_LABEL).matchAll(LABEL)]
    .map(({ 0: { length }, 1: label = "", index }) =>
      new Label(referenceKey(label)).range(start + index, start + index + length),
    )
    .filter((label) => label.from <= to && label.to >= from);
};

export const definitionLabels = StateField.define<RangeSet<Label>>({
  create: ({ doc }) => RangeSet.of(labelsTouching(doc, 0, doc.length)),
  update: (labels, { changes, newDoc }) => {
    let updated = labels.map(changes);
    changes.iterChangedRanges((_fromA, _toA, from, to) => {
      updated = updated.update({
        filterFrom: from,
        filterTo: to,
        filter: () => false,
        add: labelsTouching(newDoc, from, to),
      });
    });
    return updated;
  },
});

const isDefinition = (state: EditorState, colon: number) => {
  const tree = syntaxTree(state);
  if (colon >= tree.length) return true;
  const mark = tree.resolve(colon, 1);
  return mark.name === "LinkMark" && mark.parent?.name === "LinkReference";
};

export const isDefined = (state: EditorState, key: string) => {
  let defined = false;
  state.field(definitionLabels).between(0, state.doc.length, (_from, to, label) => {
    defined = label.key === key && isDefinition(state, to - 1);
    return defined ? false : undefined;
  });
  return defined;
};
