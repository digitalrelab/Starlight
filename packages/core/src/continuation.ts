import type { AgentContent } from "./ports.ts";
import { starlightUpdate } from "./starlight-update.ts";

const COMPACTED = starlightUpdate(
  "The context filled up before you finished, so it was compacted. For reference, these are the messages you were working on:",
);

export const CONTINUE = starlightUpdate(
  "Check what's already done, then continue from there. Don't start over or repeat finished work, like edits and commands. Read large files and output in small parts, so the context doesn't fill up again.",
);

export const continuationOf = (request: ReadonlyArray<AgentContent>): ReadonlyArray<AgentContent> => [
  { _tag: "Text", text: COMPACTED },
  ...request,
  { _tag: "Text", text: CONTINUE },
];
