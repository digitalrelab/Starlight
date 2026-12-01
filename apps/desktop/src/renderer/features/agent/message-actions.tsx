import type { ReactNode } from "react";

export const MessageActions = ({ children }: { readonly children?: ReactNode }) => (
  <div className="flex h-control-sm opacity-0 transition-opacity group-has-focus-visible/message:opacity-100 group-hover/message:opacity-100 has-data-copied:opacity-100">
    {children}
  </div>
);
