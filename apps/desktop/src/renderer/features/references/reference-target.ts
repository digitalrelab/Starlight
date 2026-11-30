import { type LinkBase, type LinkTarget, linkTargetOf } from "@starlight/client";

type PathTarget = Extract<LinkTarget, { readonly _tag: "Path" }>;

type ReferenceTarget = Exclude<LinkTarget, PathTarget> | (PathTarget & { readonly base: LinkBase });

export const projectBase = (id: string): LinkBase => ({ _tag: "Project", id });

export const referenceTargetOf = (url: string, base: LinkBase | null): ReferenceTarget | undefined => {
  const target = linkTargetOf(url);
  if (target?._tag !== "Path") return target;
  return base === null ? undefined : { ...target, base };
};
