import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { Annotation, Compartment, EditorState, type Extension, Prec, Transaction } from "@codemirror/state";
import {
  EditorView,
  keymap,
  placeholder as placeholderText,
  ViewPlugin,
  type ViewUpdate,
} from "@codemirror/view";
import { cn } from "cn";
import { type ComponentProps, useEffect, useEffectEvent, useRef, useState } from "react";
import { changeBetween } from "./change.ts";

export interface EditorProps extends Omit<
  ComponentProps<"div">,
  "ref" | "children" | "autoFocus" | "onChange" | "onSubmit" | "onCancel"
> {
  readonly value: string;
  readonly label: string;
  readonly extensions?: Extension;
  readonly editable?: boolean;
  readonly placeholder?: string;
  readonly autoFocus?: boolean;
  readonly onChange?: (read: () => string) => void;
  readonly onPasteFiles?: (files: ReadonlyArray<File>) => Promise<string>;
  readonly onSubmit?: (withCommand: boolean) => void;
  readonly onCancel?: (() => void) | undefined;
}

const settingsOf = (
  extensions: Extension,
  label: string,
  editable: boolean,
  placeholder: string | undefined,
) => [
  extensions,
  EditorView.contentAttributes.of({ "aria-label": label }),
  EditorView.editable.of(editable),
  EditorState.readOnly.of(!editable),
  editable && placeholder ? placeholderText(placeholder) : [],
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

const filesIn = (clipboard: DataTransfer | null) =>
  clipboard && clipboard.getData("text/plain") === "" ? [...clipboard.files] : [];

const filePaste = Annotation.define<boolean>();

class FilePastes {
  readonly #pending = new Set<{ at: number }>();

  constructor(readonly view: EditorView) {}

  async insert(reading: Promise<string>) {
    const { view } = this;
    const paste = { at: view.state.selection.main.to };
    this.#pending.add(paste);
    const text = await reading;
    if (!this.#pending.delete(paste) || text === "") return;
    const { at } = paste;
    const insert = view.state.toText(text);
    view.dispatch({
      changes: { from: at, insert },
      ...(view.state.selection.main.to === at && { selection: { anchor: at + insert.length } }),
      annotations: filePaste.of(true),
      scrollIntoView: true,
      userEvent: "input.paste",
    });
  }

  update({ changes, transactions }: ViewUpdate) {
    const side = transactions.some((each) => each.annotation(filePaste)) ? 1 : -1;
    for (const paste of this.#pending) paste.at = changes.mapPos(paste.at, side);
  }

  destroy() {
    this.#pending.clear();
  }
}

const pasteFiles = (read: (files: ReadonlyArray<File>) => Promise<string> | undefined) =>
  ViewPlugin.fromClass(FilePastes, {
    eventHandlers: {
      paste({ clipboardData }, view) {
        const files = view.state.readOnly ? [] : filesIn(clipboardData);
        const reading = files.length > 0 ? read(files) : undefined;
        if (reading) void this.insert(reading);
        return reading !== undefined;
      },
    },
  });

export const Editor = ({
  value,
  label,
  extensions = [],
  editable = true,
  placeholder,
  autoFocus = false,
  className,
  onChange,
  onPasteFiles,
  onSubmit,
  onCancel,
  ...props
}: EditorProps) => {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(null);
  const synced = useRef(value);
  const settings = settingsOf(extensions, label, editable, placeholder);
  const [initial] = useState({ value, settings, autoFocus, submits: onSubmit !== undefined });
  const [compartment] = useState(() => new Compartment());
  const changed = useEffectEvent((read: () => string) => onChange?.(read));
  const pasted = useEffectEvent((files: ReadonlyArray<File>) => onPasteFiles?.(files));
  const submitted = useEffectEvent((withCommand: boolean) => onSubmit?.(withCommand));
  const cancelled = useEffectEvent(() => {
    onCancel?.();
    return onCancel !== undefined;
  });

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
          pasteFiles(pasted),
          history(),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          EditorView.updateListener.of((update) => {
            if (update.transactions.some(isLocal)) changed(() => update.state.sliceDoc());
          }),
        ],
      }),
    });
    view.current = editor;
    if (initial.autoFocus) {
      editor.focus();
      editor.dispatch({ selection: { anchor: editor.state.doc.length }, scrollIntoView: true });
    }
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
