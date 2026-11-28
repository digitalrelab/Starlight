import { type EntryTarget, entryTargetOf, type LinkBase } from "@starlight/client";
import type { RenderEmbed } from "@starlight/markdown";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { entryLink } from "#renderer/features/navigation/entry-links.ts";
import { useOpenEntry } from "#renderer/features/references/use-follow-link.ts";
import { embedSize, pictureLook } from "#renderer/features/viewer/embed-look.tsx";
import { mediaPresentationOf } from "#renderer/features/viewer/presentation.ts";
import { useStarlight } from "#renderer/lib/context.ts";

interface Props {
  readonly base: LinkBase;
  readonly target: EntryTarget;
  readonly label: string;
  readonly fallback: ReactNode;
}

const PictureEmbed = ({ base, target, label, fallback }: Props) => {
  const { queries } = useStarlight();
  const open = useOpenEntry();
  const { data: linked, isPending } = useQuery(queries.linkedEntry(base, target));
  if (isPending) return <div className="rounded-md bg-neutral" style={embedSize(null)} />;
  const link = linked && entryLink(linked);
  if (!linked?.source || !link) return fallback;
  const { entry, source } = linked;
  const presentation = mediaPresentationOf(entry.name);
  if (presentation !== "image" && presentation !== "rendition") return fallback;
  const { style, content } = pictureLook(entry, source, label);
  return (
    <Link
      {...link}
      draggable={false}
      className="relative block overflow-hidden rounded-md text-default no-underline select-none focus-ring"
      style={style}
      onClick={(event) => {
        event.preventDefault();
        void open(entry.ref);
      }}
    >
      {content}
    </Link>
  );
};

export const pictureEmbeds = (projectId: string | null): RenderEmbed | undefined => {
  if (projectId === null) return undefined;
  const base = { _tag: "Project", id: projectId } as const;
  return ({ url, ...embed }) => {
    const target = entryTargetOf(url);
    return target && <PictureEmbed base={base} target={target} {...embed} />;
  };
};
