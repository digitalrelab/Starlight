import { type Finding, type Tally, useShortcuts } from "@starlight/ui";
import { type RefObject, useState } from "react";
import type { PdfEngine } from "./engine.ts";

interface FindOptions {
  readonly engine: RefObject<PdfEngine | null>;
  readonly enabled: boolean;
  readonly tally: Tally | undefined;
  readonly onClose: () => void;
}

const selectedLine = () => {
  const selected = document.getSelection()?.toString().trim() ?? "";
  return selected.includes("\n") ? "" : selected;
};

export const useFind = ({ engine, enabled, tally, onClose }: FindOptions): Finding => {
  const [open, setOpen] = useState(false);
  const [focusRequest, setFocusRequest] = useState(0);
  const [text, setText] = useState("");

  const find = (next: string) => {
    setText(next);
    engine.current?.find.find(next);
  };
  const step = (direction: 1 | -1) => engine.current?.find.step(direction);
  const next = () => step(1);
  const previous = () => step(-1);

  const close = () => {
    setOpen(false);
    engine.current?.find.close();
    onClose();
  };

  const show = () => {
    setFocusRequest(focusRequest + 1);
    if (open) return;
    setOpen(true);
    find(selectedLine() || text);
  };

  useShortcuts([
    {
      shortcut: ["Meta", "f"],
      run: enabled ? show : undefined,
    },
    { shortcut: ["Meta", "g"], run: next },
    { shortcut: ["Shift", "Meta", "g"], run: previous },
  ]);

  return {
    open,
    focusRequest,
    text,
    tally: open && text !== "" ? tally : undefined,
    find,
    next,
    previous,
    close,
    handleKey: ({ key, shiftKey }) => {
      if (key === "Escape") close();
      else if (key === "Enter") step(shiftKey ? -1 : 1);
      else return false;
      return true;
    },
  };
};
