import { ArrowLeft01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { pausePlayback } from "@starlight/media-player";
import { Button, Icon, Theater, useShortcuts } from "@starlight/ui";
import { type ReactNode, useEffect, useState } from "react";
import {
  INSPECTOR_SHORTCUT,
  InspectorToggle,
  inspectorPanel,
  toggleInspector,
} from "#renderer/features/inspector/inspector-toggle.tsx";
import { usePanel } from "#renderer/lib/panel.ts";
import { NEXT_SHORTCUT, Pager, type PagerProps, PREVIOUS_SHORTCUT } from "./pager.tsx";
import { StatusSlot } from "./status-slot.ts";

interface Props {
  readonly backTo: string;
  readonly title?: ReactNode;
  readonly actions?: ReactNode;
  readonly menu?: ReactNode;
  readonly inspector?: ReactNode;
  readonly navigation?: ReactNode;
  readonly aside?: ReactNode;
  readonly pager: Pick<PagerProps, "onPrevious" | "onNext"> | null;
  readonly onClose: () => void;
  readonly children?: ReactNode;
}

const ViewerShortcuts = ({ pager, inspector }: Pick<Props, "pager" | "inspector">) => {
  useShortcuts([
    { shortcut: PREVIOUS_SHORTCUT, run: pager?.onPrevious },
    { shortcut: NEXT_SHORTCUT, run: pager?.onNext },
    { shortcut: INSPECTOR_SHORTCUT, run: inspector ? toggleInspector : undefined },
  ]);
  return null;
};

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
      <ViewerShortcuts pager={pager} inspector={inspector} />
      <Theater.Header className="h-titlebar app-drag">
        <Theater.Start className="ml-traffic-lights app-no-drag">
          <Button onClick={onClose} className="max-w-48">
            <Icon icon={ArrowLeft01Icon} />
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
