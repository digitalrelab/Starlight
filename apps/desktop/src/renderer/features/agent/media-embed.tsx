import {
  entryReference,
  type EntryTarget,
  entryTargetOf,
  type LinkBase,
  projectBase,
} from "@starlight/client";
import type { RenderEmbed } from "@starlight/markdown";
import { cn } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { entryLink } from "#renderer/features/navigation/entry-links.ts";
import { linkedReferenceProps } from "#renderer/features/references/linked-references.ts";
import { useOpenEntry } from "#renderer/features/references/use-follow-link.ts";
import { EmbedBar } from "#renderer/features/viewer/embed-bar.tsx";
import {
  COMPACT_AUDIO_SIZE,
  embedSize,
  pictureLook,
  playerLook,
} from "#renderer/features/viewer/embed-look.tsx";
import { isPicture, mediaPresentationOf } from "#renderer/features/viewer/presentation.ts";
import { useStarlight } from "#renderer/lib/context.ts";

export const EMBED_FRAME =
  "relative overflow-hidden rounded-md font-sans text-base text-default select-none menu-ring";

const placeholderSize = (target: EntryTarget) =>
  target._tag === "Path" && mediaPresentationOf(target.path) === "audio"
    ? COMPACT_AUDIO_SIZE
    : embedSize(null);

interface Props {
  readonly base: LinkBase;
  readonly target: EntryTarget;
  readonly label: string;
  readonly fallback: ReactNode;
}

const MediaEmbed = ({ base, target, label, fallback }: Props) => {
  const { queries } = useStarlight();
  const open = useOpenEntry();
  const { data: linked, isPending } = useQuery(queries.linkedEntry(base, target));
  if (isPending) return <div className="rounded-md bg-neutral" style={placeholderSize(target)} />;
  const link = linked && entryLink(linked);
  const presentation = linked && mediaPresentationOf(linked.entry.name);
  if (!link || !linked.source || !presentation) return fallback;
  const { entry, source } = linked;
  const linkedEntry = linkedReferenceProps(entryReference(entry.ref));
  if (isPicture(presentation)) {
    const { style, content } = pictureLook(entry, source, label);
    return (
      <Link
        {...link}
        {...linkedEntry}
        className={cn(EMBED_FRAME, "block cursor-zoom-in no-underline focus-ring")}
        style={style}
        onClick={(event) => {
          event.preventDefault();
          void open(entry.ref);
        }}
      >
        {content}
      </Link>
    );
  }
  const { className, style, content } = playerLook(presentation, source, { compactAudio: true });
  return (
    <div
      {...linkedEntry}
      role="group"
      aria-label={label || entry.name}
      className={cn(EMBED_FRAME, "group/embed", className)}
      style={style}
    >
      {content}
      <EmbedBar onOpen={() => void open(entry.ref)} />
    </div>
  );
};

export const mediaEmbeds = (projectId: string): RenderEmbed => {
  const base = projectBase(projectId);
  return ({ url, ...embed }) => {
    const target = entryTargetOf(url);
    return target && <MediaEmbed base={base} target={target} {...embed} />;
  };
};
