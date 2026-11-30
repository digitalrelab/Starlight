import { dropTargetForExternal } from "@atlaskit/pragmatic-drag-and-drop/adapter/drop-target-for-external";
import { containsFiles } from "@atlaskit/pragmatic-drag-and-drop/utils/contains-files";
import { getFiles } from "@atlaskit/pragmatic-drag-and-drop/utils/get-files";
import { type RefObject, useEffect, useEffectEvent, useState } from "react";

export const useFileDrop = (
  ref: RefObject<HTMLElement | null>,
  onDrop: (files: ReadonlyArray<File>) => void,
) => {
  const [over, setOver] = useState(false);
  const dropped = useEffectEvent(onDrop);
  useEffect(() => {
    if (!ref.current) return;
    return dropTargetForExternal({
      element: ref.current,
      canDrop: containsFiles,
      onDragEnter: () => setOver(true),
      onDragLeave: () => setOver(false),
      onDrop: (drop) => {
        setOver(false);
        dropped(getFiles(drop));
      },
    });
  }, [ref]);
  return over;
};
