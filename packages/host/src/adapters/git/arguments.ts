import type { EntryId } from "@starlight/contracts";
import type { LocatedRepository } from "@starlight/core";

export const PATCH = [
  "--no-ext-diff",
  "--no-textconv",
  "--no-color",
  "--submodule=short",
  "--ignore-submodules=dirty",
];

export const inPath = ({ root }: LocatedRepository, path: EntryId) => [
  "--",
  ...(path === root ? [] : [path]),
];
