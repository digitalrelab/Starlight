import { type EntryTarget, entryTargetOf, type LinkBase, type LinkedEntry } from "@starlight/client";
import { ExternalLinkIcon, PencilSquareIcon, TrashIcon } from "@starlight/icons";
import { EMBED_CONTROLS, embedBlocks, type EmbedLink, isOnEmbedControls } from "@starlight/markdown/editor";
import { ActionsMenu, cn, ContextMenu, Menu } from "@starlight/ui";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { type MouseEvent, type ReactNode, useState } from "react";
import { HostPortals } from "#renderer/features/editor/host-portals.tsx";
import { LocatedEntryItems } from "#renderer/features/entry-actions/located-entry-items.tsx";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { EntryName } from "#renderer/features/files/entry-name.tsx";
import { itemKindOf, KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { useOpenEntry } from "#renderer/features/references/use-follow-link.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { EmbedBar } from "./embed-bar.tsx";
import { type Look, pictureLook, playerLook } from "./embed-look.tsx";
import { isPicture, mediaPresentationOf } from "./presentation.ts";

const card = "flex items-center gap-2 bg-neutral px-3 py-2";

const controls = { [EMBED_CONTROLS]: "" };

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
            <EntryName entry={entry} />
          </>
        ),
      }
    : unavailable(`${entry.name} isn’t in a project`);

const lookOf = (linked: LinkedEntry, label: string): Look => {
  const { source, entry } = linked;
  const presentation = source ? mediaPresentationOf(entry.name) : undefined;
  if (!source || !presentation) return cardOf(linked);
  if (isPicture(presentation)) return pictureLook(entry, source, label);
  const { content, ...look } = playerLook(presentation, source);
  return {
    ...look,
    content: (
      <div {...controls} className="size-full">
        {content}
      </div>
    ),
  };
};

interface BlockProps {
  readonly embed: EmbedLink;
  readonly editable: boolean;
  readonly look: Look;
  readonly entryItems: ReactNode;
  readonly onOpen: (() => void) | undefined;
}

const Block = ({
  embed,
  editable,
  look: { className, style, enlarges, content },
  entryItems,
  onOpen,
}: BlockProps) => {
  const open = ({ target, currentTarget, defaultPrevented }: MouseEvent) => {
    if (defaultPrevented) return;
    if (target instanceof Node && currentTarget.contains(target) && !isOnEmbedControls(target)) onOpen?.();
  };
  const items = (
    <>
      {onOpen ? (
        <Menu.Item icon={ExternalLinkIcon} onClick={onOpen}>
          Open
        </Menu.Item>
      ) : null}
      {onOpen && entryItems ? <Menu.Separator /> : null}
      {entryItems}
      {editable ? (
        <>
          {entryItems ? <Menu.Separator /> : null}
          <Menu.Item icon={PencilSquareIcon} onClick={embed.editText}>
            Edit as text
          </Menu.Item>
          <Menu.Item icon={TrashIcon} onClick={embed.remove}>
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
        className={cn(
          "group/embed relative overflow-hidden rounded-md",
          enlarges && onOpen && !editable && "cursor-zoom-in",
          className,
        )}
        style={style}
        onClick={editable ? undefined : open}
        onDoubleClick={editable ? open : undefined}
      >
        {content}
        {entryItems || editable ? (
          <EmbedBar
            {...controls}
            onOpen={onOpen}
            className="[.cm-editor:focus-within_[data-selected]_&]:opacity-100"
          >
            <ActionsMenu size="sm" label="More" finalFocus={focusEditor}>
              {items}
            </ActionsMenu>
          </EmbedBar>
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
  const open = useOpenEntry();
  const { data: linked, isPending } = useQuery({
    ...queries.linkedEntry(base, target),
    placeholderData: keepPreviousData,
  });
  if (isPending) return null;
  const name = target._tag === "Path" ? target.path : embed.label || "this file";
  return (
    <Block
      embed={embed}
      editable={editable}
      look={linked ? lookOf(linked, embed.label) : unavailable(`Can’t open ${name}`)}
      entryItems={linked ? <LocatedEntryItems located={linked} /> : null}
      onOpen={linked?.location ? () => void open(linked.entry.ref) : undefined}
    />
  );
};

export const useEmbeds = (base: LinkBase, editable: boolean) => {
  const [{ extension, hosts }] = useState(() => embedBlocks((url) => entryTargetOf(url) !== undefined));
  return {
    extension,
    element: (
      <HostPortals
        hosts={hosts}
        render={(embed) => {
          const target = entryTargetOf(embed.url);
          return target && <Embed base={base} target={target} embed={embed} editable={editable} />;
        }}
      />
    ),
  };
};
