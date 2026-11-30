import type { ActivePopup } from "@starlight/markdown/editor";
import { cn, listPopup, OpenPopup } from "@starlight/ui";
import type { ComponentProps } from "react";
import { createPortal } from "react-dom";

interface Props extends ComponentProps<"div"> {
  readonly popup: ActivePopup;
}

export const EditorPopup = ({ popup, className, children, ...props }: Props) => {
  const host = popup.host();
  return host
    ? createPortal(
        <div className={cn(listPopup, className)} {...props}>
          <OpenPopup close={popup.dismiss} />
          {children}
        </div>,
        host,
      )
    : null;
};
