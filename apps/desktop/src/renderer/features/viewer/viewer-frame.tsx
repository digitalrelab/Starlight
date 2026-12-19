import { ChevronLeftIcon, Icon } from "@starlight/icons";
import { pausePlayback } from "@starlight/media-player";
import { Button, Theater } from "@starlight/ui";
import { type ReactNode, useEffect, useState } from "react";
import { InspectorToggle, inspectorPanel } from "#renderer/features/inspector/inspector-toggle.tsx";
import { WindowStrip } from "#renderer/features/shell/window-strip.tsx";
import { usePanel } from "#renderer/lib/panel.ts";
import { Pager, type PagerActions, PagerShortcuts } from "./pager.tsx";
import { StatusSlot } from "./status-slot.ts";

interface Props {
  readonly backTo: string;
  readonly title?: ReactNode;
  readonly actions?: ReactNode;
  readonly menu?: ReactNode;
  readonly inspector?: ReactNode;
  readonly navigation?: ReactNode;
  readonly aside?: ReactNode;
  readonly pager: PagerActions | null;
  readonly onClose: () => void;
  readonly children?: ReactNode;
}

export const ViewerFrame = ({
  backTo,
  title,
  actions,
  menu,
  inspector,
  navigation,
  aside,
  pager,
  onClose,
  children,
}: Props) => {
  const { open } = usePanel(inspectorPanel);
  const [statusSlot, setStatusSlot] = useState<HTMLElement | null>(null);
  const inspected = open && inspector;
  useEffect(pausePlayback, []);

  return (
    <Theater.Root onClose={onClose}>
      <PagerShortcuts onPrevious={pager?.onPrevious} onNext={pager?.onNext} />
      <WindowStrip />
      <Theater.Header className="h-titlebar app-drag">
        <Theater.Start className="ml-before-header app-no-drag">
          <Button onClick={onClose} className="max-w-48">
            <Icon icon={ChevronLeftIcon} />
            <span className="truncate">{backTo}</span>
          </Button>
        </Theater.Start>
        <Theater.Title className="relative px-4 app-no-drag">
          {title}
          <span ref={setStatusSlot} className="absolute inset-y-0 right-0 flex items-center" />
        </Theater.Title>
        <Theater.End className="app-no-drag">
          {pager && !(inspected && navigation) ? (
            <>
              <Pager {...pager} />
              <Theater.Separator />
            </>
          ) : null}
          {actions}
          {inspector ? <InspectorToggle /> : null}
          {menu}
          <Theater.Close />
        </Theater.End>
      </Theater.Header>
      <Theater.Body
        aside={
          inspected ? (
            <>
              {navigation}
              {inspector}
            </>
          ) : (
            aside
          )
        }
      >
        <Theater.Stage>
          <StatusSlot.Target value={statusSlot}>{children}</StatusSlot.Target>
        </Theater.Stage>
      </Theater.Body>
    </Theater.Root>
  );
};
