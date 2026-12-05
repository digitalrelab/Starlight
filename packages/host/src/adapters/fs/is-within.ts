import { resolve, sep } from "node:path";

const prefixOf = (base: string) => (base.endsWith(sep) ? base : base + sep);

export const isWithin = (root: string, candidate: string) => {
  const base = resolve(root);
  const target = resolve(candidate);
  return target === base || target.startsWith(prefixOf(base));
};

export const pathsBelow = (root: string) => {
  const from = prefixOf(resolve(root));
  return { from, to: from.slice(0, -1) + String.fromCharCode(sep.charCodeAt(0) + 1) };
};
