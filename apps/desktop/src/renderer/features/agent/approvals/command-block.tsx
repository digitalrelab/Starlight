import { Folder01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ReactNode } from "react";
import { well } from "#renderer/features/agent/well.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { IconText } from "./icon-text.tsx";

interface Props {
  readonly directory: string;
  readonly children: ReactNode;
}

export const CommandBlock = ({ directory, children }: Props) => (
  <div className={well}>
    <IconText icon={Folder01Icon} className="border-b border-default px-3 py-1.5">
      {reveal(directory)}
    </IconText>
    <pre className="px-3 py-2.5 font-mono wrap-anywhere whitespace-pre-wrap">{children}</pre>
  </div>
);
