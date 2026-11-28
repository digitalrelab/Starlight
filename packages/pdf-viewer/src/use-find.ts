import type { Finding, Tally } from "@starlight/ui";
import { type RefObject, useState } from "react";
import type { PdfEngine } from "./engine.ts";

interface FindOptions {
  readonly engine: RefObject<PdfEngine | null>;
  readonly tally: Tally | undefined;
  readonly onClose: () => void;
}

export const useFind = ({ engine, tally, onClose }: FindOptions): Finding => {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");

  const find = (next: string) => {
    setText(next);
    engine.current?.finder.find(next);
  };

  return {
    open,
    text,
    tally: text === "" ? undefined : tally,
    show: () => {
      if (open) return;
      setOpen(true);
      find(engine.current?.selectedLine() || text);
    },
    find,
    next: () => engine.current?.finder.step(1),
    previous: () => engine.current?.finder.step(-1),
    close: () => {
      setOpen(false);
      engine.current?.finder.close();
      onClose();
    },
  };
};
