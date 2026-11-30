import { syntaxTree } from "@codemirror/language";
import { type EditorState, RangeSet, RangeValue, StateField, type Text } from "@codemirror/state";
import type { Tree } from "@lezer/common";
import { parser, referenceKey } from "@starlight/markdown-syntax";

const MAX_LABEL_LENGTH = 999;
const LABEL = new RegExp(String.raw`(?<!\\)\[((?:\\.|[^\\[\]]){1,${MAX_LABEL_LENGTH}})\]:`, "gs");
const LABEL_REACH = String.raw`\[]:`.length + String.raw`\x`.length * MAX_LABEL_LENGTH;

interface Reference {
  readonly from: number;
  readonly to: number;
}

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

export const candidateLabels = StateField.define<RangeSet<Label>>({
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

function* candidateEnds(state: EditorState, { from, to }: Reference) {
  const key = referenceKey(state.sliceDoc(from, to));
  for (const label = state.field(candidateLabels).iter(); label.value; label.next())
    if (label.value.key === key) yield label.to;
}

const definitionAt = (tree: Tree, labelEnd: number) => {
  const { name, parent } = tree.resolve(labelEnd, -1);
  return name === "LinkMark" && parent?.name === "LinkReference" ? parent : undefined;
};

export const isDefined = (state: EditorState, reference: Reference) => {
  const tree = syntaxTree(state);
  for (const end of candidateEnds(state, reference))
    if (end > tree.length || definitionAt(tree, end)) return true;
  return false;
};

const wholeTrees = new WeakMap<Text, Tree>();

const wholeTreeOf = (doc: Text) => {
  const tree = wholeTrees.get(doc) ?? parser.parse(doc.toString());
  wholeTrees.set(doc, tree);
  return tree;
};

export const definedDestination = (state: EditorState, reference: Reference) => {
  const parsed = syntaxTree(state);
  for (const end of candidateEnds(state, reference)) {
    const tree = end > parsed.length ? wholeTreeOf(state.doc) : parsed;
    const destination = definitionAt(tree, end)?.getChild("URL");
    if (destination) return destination;
  }
  return undefined;
};
