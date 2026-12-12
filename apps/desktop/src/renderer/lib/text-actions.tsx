import { CopyIcon, PasteIcon, ScissorsIcon } from "@starlight/icons";
import { Menu } from "@starlight/ui";
import { Channel } from "#shared/channels.ts";
import type { EditCommand } from "#shared/edit-commands.ts";

type TextField = HTMLInputElement | HTMLTextAreaElement;

export interface TextContext {
  readonly editor: HTMLElement | null;
  readonly selected: boolean;
  readonly restore: () => void;
}

const isTextField = (element: Element): element is TextField =>
  element instanceof HTMLTextAreaElement ||
  (element instanceof HTMLInputElement && element.selectionStart !== null);

const fieldContext = (field: TextField): TextContext => {
  const { selectionStart, selectionEnd, selectionDirection } = field;
  return {
    editor: field,
    selected: selectionStart !== selectionEnd,
    restore: () => {
      field.focus({ preventScroll: true });
      if (selectionStart !== null && selectionEnd !== null)
        field.setSelectionRange(selectionStart, selectionEnd, selectionDirection ?? undefined);
    },
  };
};

const editorAt = (element: Element) =>
  element instanceof HTMLElement && element.isContentEditable
    ? element.closest<HTMLElement>("[contenteditable]:not([contenteditable=false])")
    : null;

export const textContextAt = (target: EventTarget): TextContext | null => {
  if (!(target instanceof Element)) return null;
  const field = target.closest("input, textarea");
  if (field && isTextField(field)) return fieldContext(field);
  const editor = editorAt(target);
  const selection = getSelection();
  const selected =
    !!selection &&
    !selection.isCollapsed &&
    (editor ? editor.contains(selection.anchorNode) : selection.containsNode(target, true));
  if (!editor && !selected) return null;
  const ranges = selection
    ? Array.from({ length: selection.rangeCount }, (_, index) => selection.getRangeAt(index).cloneRange())
    : [];
  return {
    editor,
    selected,
    restore: () => {
      editor?.focus({ preventScroll: true });
      selection?.removeAllRanges();
      for (const range of ranges) selection?.addRange(range);
    },
  };
};

export const runTextAction = ({ restore }: TextContext, command: EditCommand) => {
  restore();
  window.postMessage({ type: Channel.edit, command }, "*");
};

interface Props {
  readonly context: TextContext;
  readonly onPick: (command: EditCommand) => void;
}

export const TextActionItems = ({ context: { editor, selected }, onPick }: Props) => (
  <>
    {editor ? (
      <Menu.Item icon={ScissorsIcon} disabled={!selected} onClick={() => onPick("cut")}>
        Cut
      </Menu.Item>
    ) : null}
    <Menu.Item icon={CopyIcon} disabled={!selected} onClick={() => onPick("copy")}>
      Copy
    </Menu.Item>
    {editor ? (
      <Menu.Item icon={PasteIcon} onClick={() => onPick("paste")}>
        Paste
      </Menu.Item>
    ) : null}
  </>
);
