import { PanelRightIcon } from "@hugeicons-pro/core-stroke-rounded";
import { IconButton, Popover, PopoverContent, PopoverTrigger } from "@starlight/ui";
import { type ReactNode, useRef } from "react";
import { PageHeader } from "#renderer/features/shell/page-header.tsx";
import { FileDropZone } from "#renderer/lib/file-drop.tsx";
import { useElementWidth } from "#renderer/lib/use-element-width.ts";

const LABEL = "Chat details";
const MIN_WIDTH_WITH_PANEL = 896;

interface Props {
  readonly panel: ReactNode;
  readonly children: ReactNode;
}

export const ChatLayout = ({ panel, children }: Props) => {
  const page = useRef<HTMLDivElement>(null);
  const fits = useElementWidth(page) >= MIN_WIDTH_WITH_PANEL;

  return (
    <FileDropZone className="flex min-h-0 flex-1">
      <div ref={page} className="flex min-w-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
        {panel && fits ? (
          <aside aria-label={LABEL} className="my-2 mr-2 flex w-72 shrink-0 flex-col">
            {panel}
          </aside>
        ) : null}
      </div>
      {panel && !fits ? (
        <PageHeader
          actions={
            <Popover>
              <PopoverTrigger render={<IconButton icon={PanelRightIcon} label={LABEL} />} />
              <PopoverContent align="end" aria-label={LABEL} className="w-80">
                {panel}
              </PopoverContent>
            </Popover>
          }
        />
      ) : null}
    </FileDropZone>
  );
};
