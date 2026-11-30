import { useState } from "react";
import { type ChangeTree, CONFLICTS, foldersAbove } from "./change-tree.ts";

const OPEN_ALL_LIMIT = 50;

export const useOpenFolders = (tree: ChangeTree, total: number, shown: string | undefined) => {
  const [opensAll, setOpensAll] = useState<boolean>();
  const [flipped, setFlipped] = useState<ReadonlySet<string>>(new Set());
  const [revealed, setRevealed] = useState<string>();

  const isOpen = (folder: string) => (folder === CONFLICTS || opensAll === true) !== flipped.has(folder);
  const flip = (folders: ReadonlyArray<string>) => {
    const next = new Set(flipped);
    for (const folder of folders) if (!next.delete(folder)) next.add(folder);
    setFlipped(next);
  };

  if (opensAll === undefined) {
    if (total > 0) setOpensAll(total <= OPEN_ALL_LIMIT);
  } else if (shown !== revealed) {
    setRevealed(shown);
    if (shown !== undefined) flip(foldersAbove(tree, shown).filter((folder) => !isOpen(folder)));
  }

  return { isOpen, toggle: (folder: string) => flip([folder]) };
};
