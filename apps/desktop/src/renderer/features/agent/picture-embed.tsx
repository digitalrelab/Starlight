import { type EntryTarget, entryTargetOf, type LinkBase } from "@starlight/client";
import type { RenderEmbed } from "@starlight/markdown";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { type ReactNode, use } from "react";
import { EntryLinkContext } from "#renderer/features/references/entry-link-context.ts";
import { useOpenEntry } from "#renderer/features/references/use-follow-link.ts";
import { embedSize, pictureLook } from "#renderer/features/viewer/embed-look.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { isLinkedPicture } from "./chat-pictures.ts";

interface Props {
  readonly base: LinkBase;
  readonly target: EntryTarget;
  readonly label: string;
  readonly fallback: ReactNode;
}

const PictureEmbed = ({ base, target, label, fallback }: Props) => {
  const { queries } = useStarlight();
  const open = useOpenEntry();
  const linkOf = use(EntryLinkContext);
  const { data: linked, isPending } = useQuery(queries.linkedEntry(base, target));
  if (isPending) return <div className="rounded-md bg-neutral" style={embedSize(null)} />;
  const link = linked && linkOf(linked);
  if (!link || !isLinkedPicture(linked)) return fallback;
  const { entry, source } = linked;
  const { style, content } = pictureLook(entry, source, label);
  return (
    <Link
      {...link}
      draggable={false}
      className="relative block cursor-zoom-in overflow-hidden rounded-md text-default no-underline select-none focus-ring"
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
