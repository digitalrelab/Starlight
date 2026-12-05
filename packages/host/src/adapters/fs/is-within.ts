import { resolve, sep } from "node:path";

const asFolder = (path: string) => (path.endsWith(sep) ? path : path + sep);

export const isWithin = (root: string, candidate: string) => {
  const base = resolve(root);
  const target = resolve(candidate);
  return target === base || target.startsWith(asFolder(base));
};

export const prefixBelow = (root: string) => asFolder(resolve(root));
