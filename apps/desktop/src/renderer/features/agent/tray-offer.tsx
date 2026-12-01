import { XIcon } from "@starlight/icons";
import { IconButton } from "@starlight/ui";
import type { ReactNode } from "react";

interface Props {
  readonly title: string;
  readonly detail?: string;
  readonly onDismiss: () => void;
  readonly children: ReactNode;
}

export const TrayOffer = ({ title, detail, onDismiss, children }: Props) => (
  <section aria-label={title} className="flex items-center gap-1 py-2 pr-2 pl-4">
    <div className="flex min-w-0 flex-1 gap-2">
      <h2 className="max-w-full shrink-0 truncate">{title}</h2>
      {detail ? <p className="min-w-0 truncate text-subtle">{detail}</p> : null}
    </div>
    {children}
    <IconButton icon={XIcon} label="Not now" onClick={onDismiss} />
  </section>
);
