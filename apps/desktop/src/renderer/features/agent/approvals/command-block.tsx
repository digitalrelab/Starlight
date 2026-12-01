import { Folder01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { CommandText, type CommandTextProps } from "#renderer/features/agent/command-text.tsx";
import { well } from "#renderer/features/agent/well.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { IconText } from "./icon-text.tsx";

interface Props extends CommandTextProps {
  readonly directory: string;
}

export const CommandBlock = ({ directory, ...text }: Props) => (
  <div className={well}>
    <IconText icon={Folder01Icon} className="border-b border-default px-3 py-1.5">
      {reveal(directory)}
    </IconText>
    <CommandText {...text} />
  </div>
);
