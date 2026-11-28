import type { Project } from "@starlight/client";
import { cn } from "@starlight/ui";

const TINTS = [
  "text-accent-red",
  "text-accent-orange",
  "text-accent-yellow",
  "text-accent-lime",
  "text-accent-green",
  "text-accent-teal",
  "text-accent-cyan",
  "text-accent-blue",
  "text-accent-indigo",
  "text-accent-purple",
  "text-accent-magenta",
  "text-accent-pink",
] as const;

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

const tint = (id: string) => {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) hash = (hash * 31 + id.charCodeAt(index)) >>> 0;
  return TINTS[hash % TINTS.length];
};

export const ProjectMark = ({ project }: { readonly project: Pick<Project, "id" | "name"> }) => (
  <span
    aria-hidden
    className={cn(
      "flex size-4 shrink-0 items-center justify-center rounded-xs bg-current/15 text-xs font-semibold",
      tint(project.id),
    )}
  >
    {graphemes.segment(project.name.trim()).containing(0)?.segment.toUpperCase()}
  </span>
);
