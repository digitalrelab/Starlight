import {
  Delete02Icon,
  LinkSquare02Icon,
  MoreHorizontalIcon,
  PencilEdit02Icon,
} from "@hugeicons-pro/core-stroke-rounded";
import { type EntryTarget, type LinkBase, type LinkedEntry, linkTargetOf } from "@starlight/client";
import { EMBED_CONTROLS, embedBlocks, type EmbedLink, isOnEmbedControls } from "@starlight/markdown/editor";
import { cn, ContextMenu, IconButton, Menu } from "@starlight/ui";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type CSSProperties, type MouseEvent, type ReactNode, useState } from "react";
import { LinkPortals } from "#renderer/features/editor/link-portals.tsx";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { entryLink } from "#renderer/features/navigation/entry-links.ts";
import { itemKindOf, KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { fittedSize } from "#renderer/lib/fitted-size.ts";
import { Audio, Picture, Video } from "./media.tsx";
import { embeddedPictureUrl, mediaPresentationOf } from "./presentation.ts";

const PICTURE_WIDTH = 640;
const MAX_HEIGHT = 480;
const UNKNOWN_DIMENSIONS = { width: 16, height: 9 };

const card = "flex items-center gap-2 bg-neutral px-3 py-2";

const controls = { [EMBED_CONTROLS]: "" };

const targetOf = (url: string): EntryTarget | undefined => {
  const target = linkTargetOf(url);
  return target?._tag === "Chat" ? undefined : target;
};

interface Look {
  readonly className?: string;
  readonly style?: CSSProperties;
  readonly content: ReactNode;
}

const unavailable = (message: string): Look => ({
  className: cn(card, "text-subtlest"),
  content: (
    <>
      <KindIcon kind="other" size={16} className="shrink-0" />
      <span className="truncate">{message}</span>
    </>
  ),
});

const cardOf = ({ entry, token, location }: LinkedEntry): Look =>
  location
    ? {
        className: cn(card, "text-default"),
        content: (
          <>
            <EntryIcon kind={itemKindOf(entry)} token={token} />
            <span className="truncate">{entry.name}</span>
          </>
        ),
      }
    : unavailable(`${entry.name} isn’t in a project`);

const lookOf = (linked: LinkedEntry, label: string): Look => {
  const { source, entry } = linked;
  const presentation = source ? mediaPresentationOf(entry.name) : undefined;
  if (!source || !presentation) return cardOf(linked);
  const size = fittedSize(source.dimensions ?? UNKNOWN_DIMENSIONS, MAX_HEIGHT);
  switch (presentation) {
    case "video":
      return {
        style: size,
        content: (
          <div {...controls} className="size-full">
            <Video source={source} />
          </div>
        ),
      };
    case "audio":
      return {
        className: "h-72 bg-neutral",
        content: (
          <div {...controls} className="size-full">
            <Audio source={source} />
          </div>
        ),
      };
    case "image":
    case "rendition":
      return {
        style: { ...size, maxWidth: source.dimensions?.width },
        content: (
          <Picture
            key={source.token}
            name={label || entry.name}
            source={source}
            url={embeddedPictureUrl(source, entry.name, PICTURE_WIDTH)}
          />
        ),
      };
  }
};

interface BlockProps {
  readonly embed: EmbedLink;
  readonly editable: boolean;
  readonly look: Look;
  readonly onOpen: (() => void) | undefined;
}

const Block = ({ embed, editable, look: { className, style, content }, onOpen }: BlockProps) => {
  const open = ({ target, currentTarget, defaultPrevented }: MouseEvent) => {
    if (defaultPrevented) return;
    if (target instanceof Node && currentTarget.contains(target) && !isOnEmbedControls(target)) onOpen?.();
  };
  const items = (
    <>
      {onOpen ? (
        <Menu.Item icon={LinkSquare02Icon} onClick={onOpen}>
          Open
        </Menu.Item>
      ) : null}
      {editable ? (
        <>
          <Menu.Item icon={PencilEdit02Icon} onClick={embed.editText}>
            Edit as text
          </Menu.Item>
          <Menu.Item icon={Delete02Icon} onClick={embed.remove}>
            Remove embed
          </Menu.Item>
        </>
      ) : null}
    </>
  );
  const focusEditor = () => embed.editor;
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger
        className={cn("group/embed relative overflow-hidden rounded-md", className)}
        style={style}
        onClick={editable ? undefined : open}
        onDoubleClick={editable ? open : undefined}
      >
        {content}
        {onOpen || editable ? (
          <div
            {...controls}
            className="absolute top-1 right-1 z-10 flex gap-0.5 rounded-full bg-surface-overlay p-0.5 opacity-0 shadow-overlay transition-opacity group-focus-within/embed:opacity-100 group-hover/embed:opacity-100 group-engaged/embed:opacity-100 [.cm-editor:focus-within_[data-selected]_&]:opacity-100"
          >
            {onOpen ? <IconButton size="sm" icon={LinkSquare02Icon} label="Open" onClick={onOpen} /> : null}
            <Menu.Root>
              <Menu.Trigger render={<IconButton size="sm" icon={MoreHorizontalIcon} label="More" />} />
              <Menu.Popup finalFocus={focusEditor}>{items}</Menu.Popup>
            </Menu.Root>
          </div>
        ) : null}
      </ContextMenu.Trigger>
      <ContextMenu.Popup finalFocus={focusEditor}>{items}</ContextMenu.Popup>
    </ContextMenu.Root>
  );
};

interface EmbedProps {
  readonly base: LinkBase;
  readonly target: EntryTarget;
  readonly embed: EmbedLink;
  readonly editable: boolean;
}

const Embed = ({ base, target, embed, editable }: EmbedProps) => {
  const { queries } = useStarlight();
  const navigate = useNavigate();
  const { data: linked, isPending } = useQuery({
    ...queries.linkedEntry(base, target),
    placeholderData: keepPreviousData,
  });
  if (isPending) return null;
  const link = linked ? entryLink(linked) : undefined;
  const name = target._tag === "Path" ? target.path : embed.label || "this file";
  return (
    <Block
      embed={embed}
      editable={editable}
      look={linked ? lookOf(linked, embed.label) : unavailable(`Can’t open ${name}`)}
      onOpen={link && (() => void navigate(link))}
    />
  );
};

export const useEmbeds = (base: LinkBase, editable: boolean) => {
  const [{ extension, hosts }] = useState(() => embedBlocks((url) => targetOf(url) !== undefined));
  return {
    extension,
    element: (
      <LinkPortals
        hosts={hosts}
        render={(embed) => {
          const target = targetOf(embed.url);
          return target && <Embed base={base} target={target} embed={embed} editable={editable} />;
        }}
      />
    ),
  };
};
