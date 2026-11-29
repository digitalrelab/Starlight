import { Folder01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Icon } from "@starlight/ui";
import type { ReactNode } from "react";
import { reveal } from "#renderer/lib/hidden-characters.ts";

interface Props {
  readonly directory: string;
  readonly children: ReactNode;
}

export const CommandBlock = ({ directory, children }: Props) => (
  <figure className="overflow-clip rounded-md border border-default bg-surface-sunken">
    <figcaption className="flex gap-1.5 border-b border-default px-3 py-1.5 text-subtle">
      <span className="flex h-lh shrink-0 items-center">
        <Icon icon={Folder01Icon} size={14} />
      </span>
      <span className="min-w-0 wrap-anywhere">{reveal(directory)}</span>
    </figcaption>
    <pre className="px-3 py-2.5 font-mono wrap-anywhere whitespace-pre-wrap">{children}</pre>
  </figure>
);
