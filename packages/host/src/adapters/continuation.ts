import type { AgentContent } from "@starlight/core";

const FROM_STARLIGHT = "Update from Starlight, not the user:";

const OVERFLOWED =
  "The context filled up before you finished, so it was compacted. For reference, these are the messages you were working on:";

const CONTINUE =
  "Check what's already done, then continue from there. Don't start over or repeat finished work, like edits and commands. Read large files and output in small parts, so the context doesn't fill up again.";

export const continuationOf = (request: ReadonlyArray<AgentContent>): ReadonlyArray<AgentContent> => [
  { _tag: "Text", text: `${FROM_STARLIGHT} ${OVERFLOWED}` },
  ...request,
  { _tag: "Text", text: `${FROM_STARLIGHT} ${CONTINUE}` },
];
