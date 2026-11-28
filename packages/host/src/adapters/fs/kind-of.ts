import type { BigIntStats } from "node:fs";
import type { EntryKind } from "@starlight/contracts";

export const kindOf = (s: BigIntStats): EntryKind =>
  s.isDirectory() ? "directory" : s.isFile() ? "file" : s.isSymbolicLink() ? "symlink" : "other";
