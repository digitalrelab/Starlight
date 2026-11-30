import { LinkSquare02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { type EntryTarget, entryTargetOf, type LinkBase } from "@starlight/client";
import type { RenderEmbed } from "@starlight/markdown";
import { cn, IconButton } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { type ReactNode, use } from "react";
import { EntryLinkContext } from "#renderer/features/references/entry-link-context.ts";
import { useOpenEntry } from "#renderer/features/references/use-follow-link.ts";
import { EmbedBar } from "#renderer/features/viewer/embed-bar.tsx";
import { embedSize, pictureLook, playerLook } from "#renderer/features/viewer/embed-look.tsx";
import { isPicture, mediaPresentationOf } from "#renderer/features/viewer/presentation.ts";
import { useStarlight } from "#renderer/lib/context.ts";

interface Props {
  readonly base: LinkBase;
  readonly target: EntryTarget;
  readonly label: string;
  readonly fallback: ReactNode;
}

const MediaEmbed = ({ base, target, label, fallback }: Props) => {
  const { queries } = useStarlight();
  const open = useOpenEntry();
  const linkOf = use(EntryLinkContext);
  const { data: linked, isPending } = useQuery(queries.linkedEntry(base, target));
  if (isPending) return <div className="rounded-md bg-neutral" style={embedSize(null)} />;
  const link = linked && linkOf(linked);
  const presentation = linked && mediaPresentationOf(linked.entry.name);
  if (!link || !linked.source || !presentation) return fallback;
  const { entry, source } = linked;
  if (isPicture(presentation)) {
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
  }
  const { className, style, content } = playerLook(presentation, source);
  return (
    <div
      role="group"
      aria-label={label || entry.name}
      className={cn(
        "group/embed relative overflow-hidden rounded-md font-sans text-base text-default select-none",
        className,
      )}
      style={style}
    >
      {content}
      <EmbedBar>
        <IconButton size="sm" icon={LinkSquare02Icon} label="Open" onClick={() => void open(entry.ref)} />
      </EmbedBar>
    </div>
  );
};

export const mediaEmbeds = (projectId: string): RenderEmbed => {
  const base = { _tag: "Project", id: projectId } as const;
  return ({ url, ...embed }) => {
    const target = entryTargetOf(url);
    return target && <MediaEmbed base={base} target={target} {...embed} />;
  };
};
