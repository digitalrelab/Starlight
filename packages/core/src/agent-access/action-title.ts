import {
  type AgentAction,
  entryName,
  type EntryRef,
  localRef,
  referenceUrl,
  type StepTitle,
} from "@starlight/contracts";
import { markdownLink, phrase, plain } from "#agent-tools/tool.ts";
import { shorten } from "#shorten.ts";

const COMMAND_LIMIT = 2000;
const FILES_SHOWN = 3;

export const commandTitle = (command: string, withSecrets: boolean): StepTitle => ({
  _tag: "Command",
  command: shorten(command.trim(), COMMAND_LIMIT),
  withSecrets,
});

export const actionTitle = (action: AgentAction, isInProject: (ref: EntryRef) => boolean): StepTitle => {
  const fileTitle = (path: string) => {
    const ref = localRef(path);
    return isInProject(ref)
      ? markdownLink(entryName(ref), referenceUrl({ _tag: "Entry", ref }))
      : `“${plain(path)}”`;
  };
  switch (action._tag) {
    case "Command":
      return commandTitle(action.command, false);
    case "Read":
      return phrase("Read", fileTitle(action.file));
    case "Edit": {
      const shown = action.files.slice(0, FILES_SHOWN).map(fileTitle).join(", ");
      const more = action.files.length - FILES_SHOWN;
      return phrase("Edit", more > 0 ? `${shown} and ${more} more` : shown);
    }
  }
};
