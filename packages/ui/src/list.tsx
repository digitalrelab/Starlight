import { cn } from "cn";
import type { PointerEvent, ReactNode } from "react";
import { groupLabel } from "./group-label.ts";
import { popupSurface } from "./popup.ts";

export const listPopup = cn(popupSurface, "min-w-48 max-w-80");

export const NO_MATCHES = "No matches";

export const listBody = "flex flex-col p-1.5";

export const listGroupLabel = cn("flex h-7 items-center px-2", groupLabel);

export const listItem =
  "flex min-h-8 shrink-0 items-center gap-2 rounded-md px-2 text-subtle outline-none select-none data-[disabled]:opacity-50 data-[highlighted]:bg-neutral data-[highlighted]:text-default";

export const listIndicator =
  "invisible ml-auto pl-4 text-subtle data-[checked]:visible data-[selected]:visible";

export const ItemLeading = ({ children }: { readonly children: ReactNode }) => (
  <span className="flex size-5 shrink-0 items-center justify-center text-subtle">{children}</span>
);

export const ItemHint = ({ children }: { readonly children: ReactNode }) => (
  <span className="ml-auto max-w-1/2 min-w-0 shrink-0 truncate pl-4 text-subtlest">{children}</span>
);

export const highlightable = (highlighted: boolean, highlight: () => void) => ({
  "data-highlighted": highlighted || undefined,
  onPointerMove: ({ movementX, movementY }: PointerEvent) => {
    if (!highlighted && (movementX !== 0 || movementY !== 0)) highlight();
  },
});
