import { Cancel01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { IconButton } from "@starlight/ui";
import type { ReactNode } from "react";

interface Props {
  readonly title: string;
  readonly onDismiss: () => void;
  readonly children: ReactNode;
}

export const TrayOffer = ({ title, onDismiss, children }: Props) => (
  <section aria-label={title} className="flex items-center gap-1 py-2 pr-2 pl-4">
    <h2 className="min-w-0 flex-1 truncate">{title}</h2>
    {children}
    <IconButton icon={Cancel01Icon} label="Not now" onClick={onDismiss} />
  </section>
);
