import { useRef } from "react";
import { prepareBlueprints } from "./blueprints.ts";

export const useNamingMenu = () => {
  const started = useRef(false);
  return {
    onOpenChange: (open: boolean) => {
      if (!open) return;
      started.current = false;
      prepareBlueprints();
    },
    finalFocus: () => !started.current,
    start: (begin: () => void) => () => {
      started.current = true;
      begin();
    },
  };
};
