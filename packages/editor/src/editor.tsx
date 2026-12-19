import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { Compartment, EditorState, type Extension, Prec, Transaction } from "@codemirror/state";
import { EditorView, keymap, placeholder as placeholderText } from "@codemirror/view";
import { cn } from "cn";
import {
  type ComponentProps,
  type Ref,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { changeBetween } from "./change.ts";
import { dropFiles } from "./drop-files.ts";
import { insertLater, pendingInserts, type Placement, replaceSelected } from "./insert-later.ts";
import { pasteData } from "./paste-data.ts";
import { pasteFiles } from "./paste-files.ts";
import { suggestedText, suggestions } from "./suggestion.ts";

export { type Placement, replaceSelected };

export interface EditorHandle {
  readonly focusEnd: () => void;
  readonly insertLater: (text: Promise<string>, place?: Placement) => void;
}

export interface EditorProps extends Omit<
  ComponentProps<"div">,
  "ref" | "children" | "autoFocus" | "onChange" | "onSubmit" | "onCancel"
> {
  readonly value: string;
  readonly label: string;
  readonly extensions?: Extension;
  readonly editable?: boolean;
  readonly placeholder?: string;
  readonly suggestion?: string | null;
  readonly autoFocus?: boolean;
  readonly onChange?: (read: () => string) => void;
  readonly onPasteData?: (data: DataTransfer) => boolean;
  readonly onPasteFiles?: (files: ReadonlyArray<File>) => void;
  readonly onDropFiles?: (files: ReadonlyArray<File>) => void;
  readonly onSubmit?: (withCommand: boolean) => void;
  readonly onCancel?: (() => void) | undefined;
  readonly onUpWhenEmpty?: (() => void) | undefined;
  readonly onDismissSuggestion?: (() => void) | undefined;
  readonly ref?: Ref<EditorHandle>;
}

const settingsOf = (
  extensions: Extension,
  label: string,
  editable: boolean,
  placeholder: string | undefined,
  suggestion: string | null,
) => [
  extensions,
  EditorView.contentAttributes.of({ "aria-label": label }),
  EditorView.editable.of(editable),
  EditorState.readOnly.of(!editable),
  editable && suggestion ? suggestedText.of(suggestion) : [],
  editable && placeholder && !suggestion ? placeholderText(placeholder) : [],
];

const isLocal = (transaction: Transaction) =>
  transaction.docChanged && !transaction.annotation(Transaction.remote);

const submitOnEnter = (submit: (withCommand: boolean) => void) => {
  const run = (withCommand: boolean) => (view: EditorView) => {
    if (view.composing) return false;
    submit(withCommand);
    return true;
  };
  return Prec.highest(
    keymap.of([
      { key: "Enter", run: run(false) },
      { key: "Mod-Enter", run: run(true) },
    ]),
  );
};

const cancelOnEscape = (cancel: () => boolean) =>
  Prec.highest(keymap.of([{ key: "Escape", run: (view) => !view.composing && cancel() }]));

const upWhenEmpty = (up: () => boolean) =>
  keymap.of([{ key: "ArrowUp", run: (view) => view.state.doc.length === 0 && up() }]);

const focusEnd = (view: EditorView) => {
  view.focus();
  view.dispatch({ selection: { anchor: view.state.doc.length }, scrollIntoView: true });
};

export const Editor = ({
  value,
  label,
  extensions = [],
  editable = true,
  placeholder,
  suggestion = null,
  autoFocus = false,
  className,
  onChange,
  onPasteData,
  onPasteFiles,
  onDropFiles,
  onSubmit,
  onCancel,
  onUpWhenEmpty,
  onDismissSuggestion,
  ref,
  ...props
}: EditorProps) => {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(null);
  const synced = useRef(value);
  const dismissed = useEffectEvent(() => onDismissSuggestion?.());
  const settings = settingsOf(extensions, label, editable, placeholder, suggestion);
  const [initial] = useState({
    value,
    settings,
    autoFocus,
    takesDrops: onDropFiles !== undefined,
    submits: onSubmit !== undefined,
  });
  const [compartment] = useState(() => new Compartment());
  const changed = useEffectEvent((read: () => string) => onChange?.(read));
  const pastedData = useEffectEvent((data: DataTransfer) => onPasteData?.(data) ?? false);
  const pasted = useEffectEvent((files: ReadonlyArray<File>) => {
    onPasteFiles?.(files);
    return onPasteFiles !== undefined;
  });
  const dropped = useEffectEvent((files: ReadonlyArray<File>) => onDropFiles?.(files));
  const submitted = useEffectEvent((withCommand: boolean) => onSubmit?.(withCommand));
  const cancelled = useEffectEvent(() => {
    onCancel?.();
    return onCancel !== undefined;
  });
  const upped = useEffectEvent(() => {
    onUpWhenEmpty?.();
    return onUpWhenEmpty !== undefined;
  });

  useImperativeHandle(
    ref,
    () => ({
      focusEnd: () => {
        if (view.current) focusEnd(view.current);
      },
      insertLater: (text, place) => {
        if (view.current) insertLater(view.current, text, place);
      },
    }),
    [],
  );

  useEffect(() => {
    if (!host.current) return;
    const editor = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: initial.value,
        extensions: [
          compartment.of(initial.settings),
          initial.submits ? submitOnEnter(submitted) : [],
          cancelOnEscape(cancelled),
          upWhenEmpty(upped),
          suggestions(dismissed),
          pendingInserts,
          pasteData(pastedData),
          pasteFiles(pasted),
          initial.takesDrops ? dropFiles(dropped) : [],
          history(),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          EditorView.updateListener.of((update) => {
            if (update.transactions.some(isLocal)) changed(() => update.state.sliceDoc());
          }),
        ],
      }),
    });
    view.current = editor;
    if (initial.autoFocus) focusEnd(editor);
    return () => {
      view.current = null;
      editor.destroy();
    };
  }, [initial, compartment]);

  useEffect(() => {
    view.current?.dispatch({ effects: compartment.reconfigure(settings) });
  }, [compartment, settings]);

  useEffect(() => {
    const editor = view.current;
    if (!editor || value === synced.current) return;
    synced.current = value;
    const change = changeBetween(editor.state.sliceDoc(), value);
    if (!change) return;
    editor.dispatch({
      changes: { from: change.fromA, to: change.toA, insert: value.slice(change.fromB, change.toB) },
      annotations: [Transaction.remote.of(true), Transaction.addToHistory.of(false)],
    });
  }, [value]);

  return <div ref={host} className={cn("editor", className)} {...props} />;
};
