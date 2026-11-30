import { dropTargetForExternal } from "@atlaskit/pragmatic-drag-and-drop/adapter/drop-target-for-external";
import { containsFiles } from "@atlaskit/pragmatic-drag-and-drop/utils/contains-files";
import { getFiles } from "@atlaskit/pragmatic-drag-and-drop/utils/get-files";
import { type RefObject, useEffect, useEffectEvent } from "react";
import { DROP_OVER } from "./drop-target.ts";

export const useFileDrop = (
  ref: RefObject<HTMLElement | null>,
  onDrop: (files: ReadonlyArray<File>) => void,
) => {
  const dropped = useEffectEvent(onDrop);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    return dropTargetForExternal({
      element,
      canDrop: containsFiles,
      onDragEnter: () => element.setAttribute(DROP_OVER, ""),
      onDragLeave: () => element.removeAttribute(DROP_OVER),
      onDrop: (drop) => {
        element.removeAttribute(DROP_OVER);
        dropped(getFiles(drop));
      },
    });
  }, [ref]);
};
