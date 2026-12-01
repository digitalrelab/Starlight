import { type ChatMessage, isUpdatePart } from "@starlight/contracts";
import type { AgentContent } from "./ports.ts";
import { starlightUpdate } from "./starlight-update.ts";

const COMPACTED = starlightUpdate(
  "The context filled up before you finished, so it was compacted. For reference, these are the messages you were working on:",
);

export const CONTINUE = starlightUpdate(
  "Check what's already done, then continue from there. Don't start over or repeat finished work, like edits and commands. Read large files and output in small parts, so the context doesn't fill up again.",
);

export const INTERRUPTED = starlightUpdate(
  "Starlight closed before you finished replying, and the user has asked you to continue. Anything you'd started, like a command, an edit or a subagent's work, may have finished, partly finished or never run. Check before you repeat any of it, then continue from there.",
);

const isAnswer = ({ role, parts }: ChatMessage) =>
  role === "assistant" && parts.some((part) => !isUpdatePart(part) && part._tag !== "Interrupted");

export const unansweredPrompts = (messages: ReadonlyArray<ChatMessage>) =>
  messages.slice(messages.findLastIndex(isAnswer) + 1).filter(({ role }) => role === "user");

export const continuationOf = (request: ReadonlyArray<AgentContent>): ReadonlyArray<AgentContent> => [
  { _tag: "Text", text: COMPACTED },
  ...request,
  { _tag: "Text", text: CONTINUE },
];
