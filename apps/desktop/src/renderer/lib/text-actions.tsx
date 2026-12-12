import { CopyIcon, PasteIcon, ScissorsIcon } from "@starlight/icons";
import { Menu } from "@starlight/ui";
import { Channel } from "#shared/channels.ts";
import type { EditCommand } from "#shared/edit-commands.ts";

type TextField = HTMLInputElement | HTMLTextAreaElement;

interface Place {
  readonly editor: HTMLElement | null;
  readonly selected: boolean;
  readonly restore: () => void;
}

export interface TextContext extends Pick<Place, "editor" | "selected"> {
  readonly pick: (command: EditCommand) => void;
  readonly settle: () => void;
}

const isTextField = (element: Element): element is TextField =>
  element instanceof HTMLTextAreaElement ||
  (element instanceof HTMLInputElement && element.selectionStart !== null);

const fieldPlace = (field: TextField): Place => {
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

const placeAt = (target: Element): Place | null => {
  const field = target.closest("input, textarea");
  if (field && isTextField(field)) return fieldPlace(field);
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

export const textContextAt = (target: EventTarget): TextContext | null => {
  const place = target instanceof Element ? placeAt(target) : null;
  if (!place) return null;
  let picked: EditCommand | null = null;
  return {
    editor: place.editor,
    selected: place.selected,
    pick: (command) => {
      picked = command;
    },
    settle: () => {
      if (!picked) return;
      place.restore();
      window.postMessage({ type: Channel.edit, command: picked }, "*");
      picked = null;
    },
  };
};

export const TextActionItems = ({
  context: { editor, selected, pick },
}: {
  readonly context: TextContext;
}) => (
  <>
    {editor ? (
      <Menu.Item icon={ScissorsIcon} disabled={!selected} onClick={() => pick("cut")}>
        Cut
      </Menu.Item>
    ) : null}
    <Menu.Item icon={CopyIcon} disabled={!selected} onClick={() => pick("copy")}>
      Copy
    </Menu.Item>
    {editor ? (
      <Menu.Item icon={PasteIcon} onClick={() => pick("paste")}>
        Paste
      </Menu.Item>
    ) : null}
  </>
);
