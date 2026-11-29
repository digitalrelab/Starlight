import {
  type AgentAction,
  EntryId,
  entryName,
  type EntryRef,
  LocalSource,
  referenceUrl,
} from "@starlight/contracts";
import { markdownLink, plain } from "#agent-tools/tool.ts";
import { shorten } from "#shorten.ts";

const COMMAND_LENGTH = 120;
const FILES_SHOWN = 3;

export const localRef = (path: string): EntryRef => ({ source: LocalSource, id: EntryId.make(path) });

export const commandTitle = (command: string) => `Run “${plain(shorten(command, COMMAND_LENGTH))}”`;

export const actionTitle = (action: AgentAction, isInProject: (ref: EntryRef) => boolean) => {
  const fileTitle = (path: string) => {
    const ref = localRef(path);
    return isInProject(ref)
      ? markdownLink(entryName(ref), referenceUrl({ _tag: "Entry", ref }))
      : `“${plain(path)}”`;
  };
  switch (action._tag) {
    case "Command":
      return commandTitle(action.command);
    case "Read":
      return `Read ${fileTitle(action.file)}`;
    case "Edit": {
      const shown = action.files.slice(0, FILES_SHOWN).map(fileTitle).join(", ");
      const more = action.files.length - FILES_SHOWN;
      return more > 0 ? `Edit ${shown} and ${more} more` : `Edit ${shown}`;
    }
  }
};
