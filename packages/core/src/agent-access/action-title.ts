import {
  type AgentAction,
  baseName,
  entryName,
  type EntryRef,
  localRef,
  referenceUrl,
  type StepTitle,
} from "@starlight/contracts";
import { markdownLink } from "@starlight/markdown-syntax";
import { phrase, plain } from "#agent-tools/tool.ts";
import type { WebLookup } from "#ports.ts";
import { shorten } from "#shorten.ts";
import type { SetupStep } from "#worktrees.ts";

const COMMAND_LIMIT = 2000;
const LOOKUP_LIMIT = 200;
const ITEMS_SHOWN = 3;

const quoted = (value: string) => `“${plain(value)}”`;

const listed = (items: ReadonlyArray<string>, titleOf: (item: string) => string) => {
  const shown = items.slice(0, ITEMS_SHOWN).map(titleOf).join(", ");
  const more = items.length - ITEMS_SHOWN;
  return more > 0 ? `${shown} and ${more} more` : shown;
};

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
      : quoted(path);
  };
  switch (action._tag) {
    case "Command":
      return commandTitle(action.command, false);
    case "Read":
      return phrase("Read", fileTitle(action.file));
    case "Edit":
      return phrase("Edit", listed(action.files, fileTitle));
  }
};

export const setupTitle = (step: SetupStep, base: string): StepTitle => {
  const name = plain(baseName(base));
  return step === "Update"
    ? phrase("Get", `the latest ${name}`)
    : phrase("Create", `a separate copy of ${name}`);
};

export const webLookupTitle = (lookup: WebLookup): StepTitle => {
  const titleOf = (value: string) => quoted(shorten(value, LOOKUP_LIMIT));
  if (lookup._tag === "Page") return phrase("Read", titleOf(lookup.url));
  return phrase(
    "Search",
    lookup.queries.length === 0 ? "the web" : `the web for ${listed(lookup.queries, titleOf)}`,
  );
};
