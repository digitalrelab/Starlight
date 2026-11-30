import { dropTargetForExternal } from "@atlaskit/pragmatic-drag-and-drop/adapter/drop-target-for-external";
import type { DragLocationHistory, DropTargetRecord } from "@atlaskit/pragmatic-drag-and-drop/types";
import { containsFiles } from "@atlaskit/pragmatic-drag-and-drop/utils/contains-files";
import { getFiles } from "@atlaskit/pragmatic-drag-and-drop/utils/get-files";
import {
  type ComponentProps,
  createContext,
  type RefObject,
  use,
  useEffect,
  useEffectEvent,
  useRef,
} from "react";
import { DROP_OVER } from "./drop-target.ts";

const ZoneContext = createContext<RefObject<HTMLElement | null> | null>(null);

export const FileDropZone = (props: Omit<ComponentProps<"div">, "ref">) => {
  const zone = useRef<HTMLDivElement>(null);
  return (
    <ZoneContext value={zone}>
      <div {...props} ref={zone} />
    </ZoneContext>
  );
};

interface Drag {
  readonly location: DragLocationHistory;
  readonly self: DropTargetRecord;
}

const isInnermost = ({ location, self }: Drag) => location.current.dropTargets[0]?.element === self.element;

export const useFileDrop = (
  outlined: RefObject<HTMLElement | null>,
  onDrop: (files: ReadonlyArray<File>) => void,
) => {
  const zone = use(ZoneContext);
  const dropped = useEffectEvent(onDrop);
  useEffect(() => {
    const element = outlined.current;
    if (!element) return;
    return dropTargetForExternal({
      element: zone?.current ?? element,
      canDrop: containsFiles,
      onDropTargetChange: (drag) => element.toggleAttribute(DROP_OVER, isInnermost(drag)),
      onDrop: (drop) => {
        element.removeAttribute(DROP_OVER);
        if (isInnermost(drop)) dropped(getFiles(drop));
      },
    });
  }, [outlined, zone]);
};
