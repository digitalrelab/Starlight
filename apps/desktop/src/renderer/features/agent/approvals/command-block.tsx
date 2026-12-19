import { FolderIcon } from "@starlight/icons";
import { CommandText } from "#renderer/features/agent/command-text.tsx";
import { well } from "#renderer/features/agent/well.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import type { CardProps } from "./card-props.ts";
import { IconText } from "./icon-text.tsx";

type Props = Pick<CardProps<"Command" | "SecretCommand">, "action">;

export const CommandBlock = ({ action }: Props) => (
  <div className={well}>
    <IconText icon={FolderIcon} className="border-b border-default px-3 py-1.5">
      {reveal(action.directory)}
    </IconText>
    <CommandText
      command={action.command}
      highlightedVariables={action._tag === "SecretCommand" ? action.secrets.map(({ name }) => name) : []}
    />
  </div>
);
