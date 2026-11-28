import { type EntryTarget, type LinkBase, linkTargetOf } from "@starlight/client";
import type { RenderEmbed } from "@starlight/markdown";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { entryLink } from "#renderer/features/navigation/entry-links.ts";
import { referenceLinks } from "#renderer/features/references/reference-link.tsx";
import { useOpenEntry } from "#renderer/features/references/use-follow-link.ts";
import { embeddedPicture, embeddedSize } from "#renderer/features/viewer/embedded-picture.tsx";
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
  if (isPending) return <div className="rounded-md bg-neutral" style={embeddedSize(null)} />;
  const link = linked && entryLink(linked);
  if (!linked?.source || !link) return fallback;
  const { entry, source } = linked;
  const presentation = mediaPresentationOf(entry.name);
  if (presentation !== "image" && presentation !== "rendition") return fallback;
  const { style, content } = embeddedPicture(entry, source, label);
  return (
    <Link
      {...link}
      draggable={false}
      className="relative block overflow-hidden rounded-md text-default no-underline focus-ring"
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
  const { render } = referenceLinks(projectId);
  return ({ url, label }) => {
    const target = linkTargetOf(url);
    if (!target || target._tag === "Chat") return undefined;
    return (
      <PictureEmbed
        base={base}
        target={target}
        label={label}
        fallback={render({ url, label: label || url })}
      />
    );
  };
};
