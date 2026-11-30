import type { Repository } from "@starlight/client";

export const headLabel = ({ head }: Pick<Repository, "head">) =>
  head && (head._tag === "Branch" ? head.name : head.id);
