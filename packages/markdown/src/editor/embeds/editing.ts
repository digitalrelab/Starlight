import { EditorState, Prec, Text, Transaction, type TransactionSpec } from "@codemirror/state";
import { type Command, EditorView, keymap } from "@codemirror/view";
import { caretBlock, caretOf, embedAround, type EmbedLine, type EmbedsField } from "./lines.ts";
import type { ActionsOf } from "./widget.ts";

type Direction = -1 | 1;

const COMPOSITION_KEY = 229;
const IN_PLACE = ["input.type.compose", "input.indent", "input.copyline"];
const LINE_BREAK = Text.of(["", ""]);

const bind = (keys: ReadonlyArray<string>, run: Command) => keys.map((key) => ({ key, run }));

const isPlainPress = ({ button, altKey, ctrlKey, metaKey, shiftKey }: MouseEvent) =>
  button === 0 && !altKey && !ctrlKey && !metaKey && !shiftKey;

const moveTo = (view: EditorView, anchor: number) => {
  view.dispatch({ selection: { anchor }, scrollIntoView: true });
  return true;
};

const openLine = (view: EditorView, { from, to }: EmbedLine, direction: Direction) => {
  const at = direction < 0 ? from : to;
  view.dispatch({
    changes: { from: at, insert: LINE_BREAK },
    selection: { anchor: direction < 0 ? at : at + LINE_BREAK.length },
    scrollIntoView: true,
  });
  return true;
};

const removeEmbed = (view: EditorView, { from, to }: EmbedLine) => {
  const isLast = to === view.state.doc.length;
  const start = isLast ? Math.max(0, from - 1) : from;
  view.dispatch({
    changes: { from: start, to: isLast ? to : to + 1 },
    selection: { anchor: start },
    scrollIntoView: true,
    userEvent: "delete",
  });
  view.focus();
  return true;
};

export const embedActions =
  (field: EmbedsField): ActionsOf =>
  (view, element) => {
    const withLine = (run: (line: EmbedLine) => void) => () => {
      const line = embedAround(view.state.field(field).lines, view.posAtDOM(element));
      if (line && view.state.facet(EditorView.editable)) run(line);
    };
    return {
      select: withLine(({ from }) => view.dispatch({ selection: { anchor: from } })),
      remove: withLine((line) => removeEmbed(view, line)),
      editText: withLine(({ target }) => {
        view.dispatch({ selection: { anchor: target.from, head: target.to }, scrollIntoView: true });
        view.focus();
      }),
    };
  };

const insertionIn = ({ changes }: Transaction, blocks: ReadonlyArray<EmbedLine>) => {
  const inserted: Array<{ readonly block: EmbedLine; readonly at: number; readonly text: Text }> = [];
  let isElsewhere = false;
  changes.iterChanges((fromA, toA, fromB, _toB, text) => {
    const block = fromA === toA ? embedAround(blocks, fromA) : undefined;
    if (block) inserted.push({ block, at: fromB, text });
    else isElsewhere = true;
  });
  return isElsewhere || inserted.length !== 1 ? undefined : inserted[0];
};

export const embedEditing = (field: EmbedsField) => {
  const insertBelow = (transaction: Transaction): Transaction | TransactionSpec => {
    const isText =
      transaction.isUserEvent("input") && !IN_PLACE.some((event) => transaction.isUserEvent(event));
    const insertion = isText && insertionIn(transaction, transaction.startState.field(field).blocks);
    if (!insertion) return transaction;
    const { block, at, text } = insertion;
    const startsLine = text.lines > 1 && text.line(1).length === 0;
    const endsLine = text.lines > 1 && text.line(text.lines).length === 0;
    const body = endsLine && !startsLine ? text.slice(0, text.length - LINE_BREAK.length) : text;
    const insert = startsLine ? body : LINE_BREAK.append(body);
    const caret = transaction.newSelection.main.head - at + (startsLine ? 0 : LINE_BREAK.length);
    return {
      changes: { from: block.to, insert },
      selection: { anchor: block.to + Math.min(caret, insert.length) },
      scrollIntoView: true,
      userEvent: transaction.annotation(Transaction.userEvent) ?? "input",
    };
  };

  const erase =
    (direction: Direction): Command =>
    (view) => {
      const { state } = view;
      const block = caretBlock(state, field);
      if (block) return removeEmbed(view, block);
      const caret = caretOf(state);
      if (caret === undefined) return false;
      const line = state.doc.lineAt(caret);
      const edge = direction < 0 ? line.from : line.to;
      if (line.length === 0 || caret !== edge) return false;
      const adjacent = embedAround(state.field(field).blocks, edge + direction);
      return adjacent ? moveTo(view, adjacent.from) : false;
    };

  const leave =
    (direction: Direction): Command =>
    (view) => {
      const block = caretBlock(view.state, field);
      if (!block) return false;
      const beyond = direction < 0 ? block.from - 1 : block.to + 1;
      const isOutside = beyond < 0 || beyond > view.state.doc.length;
      return isOutside ? openLine(view, block, direction) : moveTo(view, beyond);
    };

  const step =
    (direction: Direction): Command =>
    (view) => {
      const { state } = view;
      const caret = caretOf(state);
      if (caret === undefined) return false;
      if (caretBlock(state, field)) return leave(direction)(view);
      const line = state.doc.lineAt(caret);
      const beyond = direction < 0 ? line.from - 1 : line.to + 1;
      const adjacent = embedAround(state.field(field).blocks, beyond);
      if (!adjacent) return false;
      const { head } = view.moveVertically(state.selection.main, direction > 0);
      return state.doc.lineAt(head).from !== line.from && moveTo(view, adjacent.from);
    };

  return [
    Prec.high(
      keymap.of([
        ...bind(
          ["Backspace", "Shift-Backspace", "Mod-Backspace", "Alt-Backspace", "Ctrl-h", "Ctrl-Alt-h"],
          erase(-1),
        ),
        ...bind(["Delete", "Mod-Delete", "Alt-Delete", "Ctrl-d", "Ctrl-k"], erase(1)),
        ...bind(["ArrowLeft", "Ctrl-b"], leave(-1)),
        ...bind(["ArrowRight", "Ctrl-f"], leave(1)),
        ...bind(["ArrowUp", "Ctrl-p"], step(-1)),
        ...bind(["ArrowDown", "Ctrl-n"], step(1)),
        ...bind(["Ctrl-t"], ({ state }) => caretBlock(state, field) !== undefined),
      ]),
    ),
    EditorState.transactionFilter.of(insertBelow),
    EditorView.domEventHandlers({
      keydown: ({ keyCode }, view) => {
        const block = keyCode === COMPOSITION_KEY ? caretBlock(view.state, field) : undefined;
        if (block) openLine(view, block, 1);
        return false;
      },
      mousedown: (event, view) => {
        const { state } = view;
        const end = state.doc.length;
        const last = embedAround(state.field(field).blocks, end);
        const isBelow = event.clientY > view.documentTop + view.lineBlockAt(end).bottom;
        if (!last || !isBelow || !isPlainPress(event) || !state.facet(EditorView.editable)) return false;
        event.preventDefault();
        view.focus();
        return openLine(view, last, 1);
      },
    }),
  ];
};
