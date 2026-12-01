import type { ComponentProps, KeyboardEvent } from "react";
import { isPressKey } from "./press-key.ts";

const ignorePress = (event: KeyboardEvent) => {
  if (!isPressKey(event.key)) return;
  event.preventDefault();
  event.stopPropagation();
};

export const renderGuardedPopup = (props: ComponentProps<"div">, { open }: { readonly open: boolean }) => {
  const guard = open ? undefined : ignorePress;
  return <div {...props} onKeyDownCapture={guard} onKeyUpCapture={guard} />;
};
