import {
  EditorSelection,
  Prec,
  RangeSetBuilder,
  StateEffect,
  StateField,
  type Text,
} from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  EditorView,
  keymap,
  ViewPlugin,
  type ViewUpdate,
} from "@codemirror/view";
import { createStore, type ReadableStore } from "@starlight/store";

const MATCH_LIMIT = 10_000;
const COUNT_DELAY = 120;
const LOOKBEHIND = 4096;
const SPECIAL = /[.*+?^${}()|[\]\\]/g;

interface Match {
  readonly from: number;
  readonly to: number;
}

interface Tally {
  readonly total: number;
  readonly current: number | undefined;
  readonly capped: boolean;
}

interface Finding {
  readonly open: boolean;
  readonly text: string;
  readonly tally: Tally | undefined;
  readonly show: () => void;
  readonly find: (text: string) => void;
  readonly next: () => void;
  readonly previous: () => void;
  readonly close: () => void;
}

export type FindStore = ReadableStore<Finding | null>;

interface Count {
  readonly doc: Text;
  readonly text: string;
  readonly starts: ReadonlyArray<number>;
  readonly ends: ReadonlyArray<number>;
  readonly capped: boolean;
}

export const findPattern = (text: string) => new RegExp(text.replace(SPECIAL, "\\$&"), "giu");

const matchIn = (source: string, pattern: RegExp, from: number, offset = 0): Match | undefined => {
  pattern.lastIndex = from;
  const found = pattern.exec(source);
  return found ? { from: offset + found.index, to: offset + found.index + found[0].length } : undefined;
};

const matchFrom = (source: string, pattern: RegExp, from: number) =>
  matchIn(source, pattern, from) ?? matchIn(source, pattern, 0);

const lastMatchIn = (source: string, pattern: RegExp, offset: number) => {
  let last: Match | undefined;
  for (
    let match = matchIn(source, pattern, 0, offset);
    match;
    match = matchIn(source, pattern, pattern.lastIndex, offset)
  )
    last = match;
  return last;
};

const matchBefore = (doc: Text, pattern: RegExp, pos: number) => {
  for (let span = LOOKBEHIND; ; span *= 2) {
    const from = Math.max(0, pos - span);
    const match = lastMatchIn(doc.sliceString(from, pos), pattern, from);
    if (match || from === 0) return match;
  }
};

const countIn = (doc: Text, source: string, text: string): Count => {
  const pattern = findPattern(text);
  const starts: Array<number> = [];
  const ends: Array<number> = [];
  for (let match = matchIn(source, pattern, 0); match; match = matchIn(source, pattern, match.to)) {
    if (starts.length === MATCH_LIMIT) return { doc, text, starts, ends, capped: true };
    starts.push(match.from);
    ends.push(match.to);
  }
  return { doc, text, starts, ends, capped: false };
};

const indexAt = (starts: ReadonlyArray<number>, pos: number) => {
  let low = 0;
  let high = starts.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((starts[middle] ?? pos) < pos) low = middle + 1;
    else high = middle;
  }
  return low;
};

const tallyOf = ({ starts, ends, capped }: Count, { from, to }: Match): Tally => {
  const index = indexAt(starts, from);
  const current = starts[index] === from && ends[index] === to ? index + 1 : undefined;
  return { total: starts.length, current, capped };
};

const setQuery = StateEffect.define<string | null>();

const queryField = StateField.define<string | null>({
  create: () => null,
  update: (query, transaction) =>
    transaction.effects.reduce((value, effect) => (effect.is(setQuery) ? effect.value : value), query),
});

const matchMark = Decoration.mark({ class: "find-match" });
const currentMark = Decoration.mark({ class: "find-match find-match-current" });

const highlightsOf = (view: EditorView, query: string | null) => {
  if (!query) return Decoration.none;
  const pattern = findPattern(query);
  const { doc, selection } = view.state;
  const builder = new RangeSetBuilder<Decoration>();
  let covered = 0;
  for (const range of view.visibleRanges) {
    const from = Math.max(covered, doc.lineAt(range.from).from);
    const to = doc.lineAt(range.to).to;
    if (from >= to) continue;
    const source = doc.sliceString(from, to);
    for (
      let match = matchIn(source, pattern, 0, from);
      match;
      match = matchIn(source, pattern, match.to - from, from)
    ) {
      const current = match.from === selection.main.from && match.to === selection.main.to;
      builder.add(match.from, match.to, current ? currentMark : matchMark);
    }
    covered = to;
  }
  return builder.finish();
};

const reveal = ({ from, to }: Match) => ({
  selection: EditorSelection.single(from, to),
  effects: EditorView.scrollIntoView(EditorSelection.range(from, to), { y: "center" }),
  userEvent: "select.search",
});

export const finding = () => {
  const store = createStore<Finding | null>(null);
  let count: Count | undefined;
  let cached: { readonly doc: Text; readonly source: string } | undefined;
  let remembered = "";
  let counting: ReturnType<typeof setTimeout> | undefined;

  const queryOf = (view: EditorView) => view.state.field(queryField);

  const sourceOf = (doc: Text) => {
    if (cached?.doc !== doc) cached = { doc, source: doc.toString() };
    return cached.source;
  };

  const tallyFor = (view: EditorView): Tally | undefined => {
    const query = queryOf(view);
    if (!query || !count || count.text !== query) return undefined;
    const tally = tallyOf(count, view.state.selection.main);
    return count.doc === view.state.doc ? tally : { ...tally, current: undefined };
  };

  const publish = (view: EditorView) =>
    store.set({
      open: queryOf(view) !== null,
      text: queryOf(view) ?? remembered,
      tally: tallyFor(view),
      show: () => show(view),
      find: (text) => find(view, text),
      next: () => step(view, 1),
      previous: () => step(view, -1),
      close: () => close(view),
    });

  const recount = (view: EditorView, delay: number) => {
    clearTimeout(counting);
    counting = setTimeout(() => {
      const query = queryOf(view);
      count = query ? countIn(view.state.doc, sourceOf(view.state.doc), query) : undefined;
      publish(view);
    }, delay);
  };

  const find = (view: EditorView, text: string) => {
    remembered = text;
    const { doc, selection } = view.state;
    const match = text === "" ? undefined : matchFrom(sourceOf(doc), findPattern(text), selection.main.from);
    view.dispatch({ effects: setQuery.of(text) }, ...(match ? [reveal(match)] : []));
    recount(view, COUNT_DELAY);
  };

  const step = (view: EditorView, direction: 1 | -1) => {
    const query = queryOf(view);
    if (!query) return;
    const { doc, selection } = view.state;
    if (count?.doc === doc && count.text === query && count.starts.length === 0) return;
    const pattern = findPattern(query);
    const { from, to } = selection.main;
    const match =
      direction === 1
        ? matchFrom(sourceOf(doc), pattern, from === to ? from : from + 1)
        : (matchBefore(doc, pattern, from) ?? matchBefore(doc, pattern, doc.length));
    if (match) view.dispatch(reveal(match));
  };

  const show = (view: EditorView) => {
    if (queryOf(view) !== null) return;
    const { from, to } = view.state.selection.main;
    const selected = view.state.sliceDoc(from, to);
    const text = selected !== "" && !selected.includes("\n") ? selected : remembered;
    remembered = text;
    view.dispatch({ effects: setQuery.of(text) });
    recount(view, 0);
  };

  const close = (view: EditorView) => {
    if (queryOf(view) === null) return false;
    clearTimeout(counting);
    count = undefined;
    cached = undefined;
    view.dispatch({ effects: setQuery.of(null) });
    view.focus();
    return true;
  };

  class Highlights {
    decorations: DecorationSet;

    constructor(readonly view: EditorView) {
      this.decorations = highlightsOf(view, queryOf(view));
      publish(view);
    }

    update(update: ViewUpdate) {
      const query = queryOf(update.view);
      const queried = query !== update.startState.field(queryField);
      if (queried || update.docChanged || update.viewportChanged || update.selectionSet)
        this.decorations = highlightsOf(update.view, query);
      if (query && update.docChanged) recount(update.view, COUNT_DELAY);
      if (queried || (query !== null && update.selectionSet)) publish(update.view);
    }

    destroy() {
      clearTimeout(counting);
      store.set(null);
    }
  }

  const extension = [
    queryField,
    Prec.lowest(ViewPlugin.fromClass(Highlights, { decorations: (highlights) => highlights.decorations })),
    keymap.of([{ key: "Escape", run: close, stopPropagation: true }]),
  ];

  return { extension, store: store satisfies FindStore };
};
