import { Cancel01Icon, Files01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { LinkGroups, RenderedLink, RenderLink } from "@starlight/markdown";
import { Icon, IconButton, Popover, PopoverContent, PopoverTrigger, ScrollArea } from "@starlight/ui";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useRef, useState } from "react";
import { formatItems } from "#renderer/lib/format.ts";
import { CHIP_ICON_SIZE, ChipLook, chipStyle } from "./chip.tsx";
import { referenceLinks } from "./reference-link.tsx";

const ROW_HEIGHT = 32;
const REMOVE_ICON_SIZE = 14;

interface Props {
  readonly links: ReadonlyArray<RenderedLink>;
  readonly renderLink: RenderLink;
  readonly onRemove?: ((index: number) => void) | undefined;
}

interface RowsProps extends Props {
  readonly onOpen: () => void;
}

const Rows = ({ links, renderLink, onRemove, onOpen }: RowsProps) => {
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
          return link ? (
            <div
              key={key}
              role="listitem"
              aria-posinset={index + 1}
              aria-setsize={links.length}
              className="absolute inset-x-0 top-0 flex items-center gap-1"
              style={{ height: ROW_HEIGHT, transform: `translateY(${start}px)` }}
            >
              <div className="flex min-w-0 flex-1" onClick={onOpen}>
                {renderLink(link)}
              </div>
              {onRemove ? (
                <IconButton
                  type="button"
                  size="sm"
                  icon={<Icon icon={Cancel01Icon} size={REMOVE_ICON_SIZE} />}
                  label="Remove"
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
        <ChipLook value="row">
          <Rows {...props} onOpen={() => setOpen(false)} />
        </ChipLook>
      </PopoverContent>
    </Popover>
  );
};

export const referenceGroups = (projectId: string | null): LinkGroups => {
  const { recognizes, render } = referenceLinks(projectId);
  return { recognizes, render: (links) => <MentionGroup links={links} renderLink={render} /> };
};
