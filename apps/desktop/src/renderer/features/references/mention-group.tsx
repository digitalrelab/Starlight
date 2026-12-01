import { Cancel01Icon, Files01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { groupMentions, type LinkBase } from "@starlight/client";
import type { LinkGroups, RenderedLink, RenderLink } from "@starlight/markdown";
import { Icon, IconButton, Popover, PopoverContent, PopoverTrigger, ScrollArea } from "@starlight/ui";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useId, useRef, useState } from "react";
import { formatItems } from "#renderer/lib/format.ts";
import { CHIP_ICON_SIZE, ChipListContext, chipStyle } from "./chip.tsx";
import { referenceLinks } from "./reference-link.tsx";

const ROW_HEIGHT = 32;

interface Props {
  readonly links: ReadonlyArray<RenderedLink>;
  readonly renderLink: RenderLink;
  readonly onRemove?: (index: number) => void;
}

const Rows = ({ links, renderLink, onRemove }: Props) => {
  const id = useId();
  const viewport = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: links.length,
    getScrollElement: () => viewport.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 4,
  });
  return (
    <ScrollArea ref={viewport} className="max-h-72">
      <div role="list" className="relative" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map(({ index, key, start }) => {
          const link = links[index];
          const linkId = `${id}-link-${index}`;
          const removeId = `${id}-remove-${index}`;
          return link ? (
            <div
              key={key}
              role="listitem"
              aria-posinset={index + 1}
              aria-setsize={links.length}
              className="absolute inset-x-0 top-0 flex items-center gap-1"
              style={{ height: ROW_HEIGHT, transform: `translateY(${start}px)` }}
            >
              <div id={linkId} className="flex min-w-0 flex-1 self-stretch">
                {renderLink(link)}
              </div>
              {onRemove ? (
                <IconButton
                  id={removeId}
                  type="button"
                  size="sm"
                  icon={Cancel01Icon}
                  label="Remove"
                  aria-labelledby={`${removeId} ${linkId}`}
                  tooltip={false}
                  onClick={() => onRemove(index)}
                />
              ) : null}
            </div>
          ) : null;
        })}
      </div>
    </ScrollArea>
  );
};

export const MentionGroup = (props: Props) => {
  const [open, setOpen] = useState(false);
  const label = formatItems(props.links.length);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={chipStyle}>
        <Icon icon={Files01Icon} size={CHIP_ICON_SIZE} className="text-subtle" />
        {label}
      </PopoverTrigger>
      <PopoverContent align="start" aria-label={label} className="w-80 p-1.5">
        <ChipListContext value={{ onOpen: () => setOpen(false) }}>
          <Rows {...props} />
        </ChipListContext>
      </PopoverContent>
    </Popover>
  );
};

export const referenceGroups = (base: LinkBase | null): LinkGroups => {
  const { recognizes, render } = referenceLinks(base);
  return {
    recognizes,
    group: groupMentions,
    render: (links) => <MentionGroup links={links} renderLink={render} />,
  };
};
