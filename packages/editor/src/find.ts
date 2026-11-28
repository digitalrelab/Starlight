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
  type KeyBinding,
  keymap,
  runScopeHandlers,
  ViewPlugin,
  type ViewUpdate,
} from "@codemirror/view";
import { type Store, storeOf } from "#store.ts";

const MATCH_LIMIT = 10_000;
const COUNT_DELAY = 120;
const LOOKBEHIND = 4096;
const SCOPE = "find";
const SPECIAL = /[.*+?^${}()|[\]\\]/g;

interface Match {
  readonly from: number;
  readonly to: number;
}

export interface Tally {
  readonly total: number;
  readonly current: number | undefined;
  readonly capped: boolean;
}

export interface Finding {
  readonly open: boolean;
  readonly text: string;
  readonly tally: Tally | undefined;
  readonly find: (text: string) => void;
  readonly next: () => void;
  readonly previous: () => void;
  readonly close: () => void;
  readonly handleKey: (event: KeyboardEvent) => boolean;
}

export type FindStore = Store<Finding | null>;

export type FocusRequests = Pick<Store<number>, "subscribe">;

interface Count {
  readonly doc: Text;
  readonly text: string;
  readonly starts: ReadonlyArray<number>;
  readonly ends: ReadonlyArray<number>;
  readonly capped: boolean;
}

const patternOf = (text: string) => new RegExp(text.replace(SPECIAL, "\\$&"), "giu");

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
  const pattern = patternOf(text);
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
  const pattern = patternOf(query);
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
  const store = storeOf<Finding | null>(null);
  let count: Count | undefined;
  let cached: { readonly doc: Text; readonly source: string } | undefined;
  let remembered = "";
  const focusRequests = storeOf(0);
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
      find: (text) => find(view, text),
      next: () => step(view, 1),
      previous: () => step(view, -1),
      close: () => close(view),
      handleKey: (event) => handleKey(view, event),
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
    const match = text === "" ? undefined : matchFrom(sourceOf(doc), patternOf(text), selection.main.from);
    view.dispatch({ effects: setQuery.of(text) }, ...(match ? [reveal(match)] : []));
    recount(view, COUNT_DELAY);
  };

  const step = (view: EditorView, direction: 1 | -1) => {
    const query = queryOf(view);
    if (!query) return false;
    const { doc, selection } = view.state;
    if (count?.doc === doc && count.text === query && count.starts.length === 0) return true;
    const pattern = patternOf(query);
    const { from, to } = selection.main;
    const match =
      direction === 1
        ? matchFrom(sourceOf(doc), pattern, from === to ? from : from + 1)
        : (matchBefore(doc, pattern, from) ?? matchBefore(doc, pattern, doc.length));
    if (match) view.dispatch(reveal(match));
    return true;
  };

  const open = (view: EditorView) => {
    focusRequests.set(focusRequests.get() + 1);
    if (queryOf(view) !== null) {
      publish(view);
      return true;
    }
    const { from, to } = view.state.selection.main;
    const selected = view.state.sliceDoc(from, to);
    const text = selected !== "" && !selected.includes("\n") ? selected : remembered;
    remembered = text;
    view.dispatch({ effects: setQuery.of(text) });
    recount(view, 0);
    return true;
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

  const bindings: ReadonlyArray<KeyBinding> = [
    { key: "Mod-f", run: open, scope: `editor ${SCOPE}`, preventDefault: true },
    { key: "Mod-g", run: (view) => step(view, 1), shift: (view) => step(view, -1), scope: `editor ${SCOPE}` },
    { key: "F3", run: (view) => step(view, 1), shift: (view) => step(view, -1), scope: `editor ${SCOPE}` },
    { key: "Escape", run: close, scope: `editor ${SCOPE}`, stopPropagation: true },
  ];

  const handleKey = (view: EditorView, event: KeyboardEvent) => {
    if (event.key !== "Enter") return runScopeHandlers(view, event, SCOPE);
    return step(view, event.shiftKey ? -1 : 1);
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
    keymap.of(bindings),
  ];

  return {
    extension,
    store: store satisfies FindStore,
    focusRequests: focusRequests satisfies FocusRequests,
  };
};
