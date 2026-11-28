import {
  closeSearchPanel,
  findNext,
  findPrevious,
  getSearchQuery,
  openSearchPanel,
  SearchQuery,
  search,
  setSearchQuery,
} from "@codemirror/search";
import { EditorSelection, type EditorState, type SelectionRange, type Text } from "@codemirror/state";
import { EditorView, type KeyBinding, keymap, runScopeHandlers } from "@codemirror/view";
import { type Store, storeOf } from "#store.ts";

export const MATCH_LIMIT = 1000;

const SCOPE = "search-panel";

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
  readonly panel: HTMLElement;
  readonly text: string;
  readonly tally: () => Tally;
  readonly find: (text: string) => void;
  readonly next: () => void;
  readonly previous: () => void;
  readonly close: () => void;
  readonly handleKey: (event: KeyboardEvent) => boolean;
}

export type FindStore = Store<Finding | null>;

const reveal = ({ from, to }: Match) =>
  EditorView.scrollIntoView(EditorSelection.range(from, to), { y: "center" });

const bindings: ReadonlyArray<KeyBinding> = [
  { key: "Mod-f", run: openSearchPanel, scope: `editor ${SCOPE}` },
  { key: "Mod-g", run: findNext, shift: findPrevious, scope: `editor ${SCOPE}`, preventDefault: true },
  { key: "F3", run: findNext, shift: findPrevious, scope: `editor ${SCOPE}`, preventDefault: true },
  { key: "Escape", run: closeSearchPanel, scope: `editor ${SCOPE}` },
];

const firstMatchFrom = (state: EditorState, query: SearchQuery, from: number): Match | undefined => {
  const after = query.getCursor(state, from).next();
  if (!after.done) return after.value;
  const first = query.getCursor(state).next();
  return first.done ? undefined : first.value;
};

const findText = (view: EditorView, text: string) => {
  const query = new SearchQuery({ search: text, literal: true });
  const match = query.valid ? firstMatchFrom(view.state, query, view.state.selection.main.from) : undefined;
  view.dispatch({
    effects: match ? [setSearchQuery.of(query), reveal(match)] : setSearchQuery.of(query),
    ...(match && { selection: EditorSelection.single(match.from, match.to) }),
    userEvent: "select.search",
  });
};

const matchesIn = (doc: Text, query: SearchQuery) => {
  const matches: Array<Match> = [];
  if (!query.valid) return matches;
  const cursor = query.getCursor(doc);
  for (let next = cursor.next(); !next.done && matches.length <= MATCH_LIMIT; next = cursor.next())
    matches.push(next.value);
  return matches;
};

const tallyOf = (matches: ReadonlyArray<Match>, { from, to }: SelectionRange): Tally => {
  const current = matches.findIndex((match) => match.from === from && match.to === to);
  return {
    total: Math.min(matches.length, MATCH_LIMIT),
    current: current === -1 ? undefined : current + 1,
    capped: matches.length > MATCH_LIMIT,
  };
};

export const finding = () => {
  const store = storeOf<Finding | null>(null);
  let counted:
    | { readonly doc: Text; readonly query: SearchQuery; readonly matches: Array<Match> }
    | undefined;

  const matchesOf = (doc: Text, query: SearchQuery) => {
    if (counted?.doc !== doc || !counted.query.eq(query))
      counted = { doc, query, matches: matchesIn(doc, query) };
    return counted.matches;
  };

  const findingOf = (view: EditorView, panel: HTMLElement, state: EditorState): Finding => {
    const query = getSearchQuery(state);
    return {
      panel,
      text: query.search,
      tally: () => tallyOf(matchesOf(state.doc, query), state.selection.main),
      find: (text) => findText(view, text),
      next: () => void findNext(view),
      previous: () => void findPrevious(view),
      close: () => void closeSearchPanel(view),
      handleKey: (event) => {
        if (event.key !== "Enter") return runScopeHandlers(view, event, SCOPE);
        (event.shiftKey ? findPrevious : findNext)(view);
        return true;
      },
    };
  };

  const extension = [
    search({
      top: true,
      literal: true,
      scrollToMatch: reveal,
      createPanel: (view) => {
        const panel = document.createElement("div");
        panel.className = "find-panel";
        return {
          dom: panel,
          top: true,
          mount: () => store.set(findingOf(view, panel, view.state)),
          update: ({ state, startState }) => {
            if (state !== startState) store.set(findingOf(view, panel, state));
          },
          destroy: () => {
            counted = undefined;
            store.set(null);
          },
        };
      },
    }),
    keymap.of(bindings),
  ];

  return { extension, store: store satisfies FindStore };
};
