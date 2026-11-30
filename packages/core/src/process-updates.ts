import type { ChatId, ChatMessage, MessagePart, ProcessEnded } from "@starlight/contracts";
import { starlightUpdate } from "./starlight-update.ts";

const MAX_AUTOMATIC_REPLIES = 10;
const MAX_REPLIES_TO_CRASHES = 1;

const endingText = ({ id, kind, name, ending }: ProcessEnded) => {
  const process = `${kind} “${name}” (ID: ${id})`;
  switch (ending._tag) {
    case "Stopped":
      return `The user stopped the ${process}.`;
    case "Finished":
      return `The ${process} ${kind === "server" ? "exited" : "finished"} by itself.`;
    case "Failed":
      return `The ${process} ${kind === "server" ? "crashed" : "failed"}. ${ending.message}`;
    case "Interrupted":
      return `The ${process} stopped when Starlight closed.`;
  }
};

export const processUpdateText = (update: ProcessEnded) => starlightUpdate(endingText(update));

const FROM_AGENT: ReadonlySet<MessagePart["_tag"]> = new Set([
  "Text",
  "Thinking",
  "Tool",
  "Subagent",
  "Image",
]);

export const isUpdate = ({ parts }: ChatMessage) =>
  parts.length > 0 && parts.every(({ _tag }) => _tag === "ProcessEnded");

const isFromAgent = ({ role, parts }: ChatMessage) =>
  role === "assistant" && parts.some(({ _tag }) => FROM_AGENT.has(_tag));

const afterAgent = (messages: ReadonlyArray<ChatMessage>) =>
  messages.slice(messages.findLastIndex(isFromAgent) + 1);

export const undeliveredUpdates = (messages: ReadonlyArray<ChatMessage>) =>
  afterAgent(messages).filter(isUpdate);

export const unansweredMessages = (messages: ReadonlyArray<ChatMessage>) =>
  afterAgent(messages).filter((message) => message.role === "user" || isUpdate(message));

const isCrash = ({ kind, ending }: ProcessEnded) =>
  kind === "server" && (ending._tag === "Failed" || ending._tag === "Finished");

export const makeAutomaticReplies = () => {
  const counts = new Map<ChatId, { readonly total: number; readonly toCrashes: number }>();
  return {
    claim: (chatId: ChatId, causes: ReadonlyArray<ProcessEnded>) => {
      if (causes.some(({ ending }) => ending._tag === "Stopped")) return true;
      const { total, toCrashes } = counts.get(chatId) ?? { total: 0, toCrashes: 0 };
      if (total >= MAX_AUTOMATIC_REPLIES) return false;
      if (toCrashes >= MAX_REPLIES_TO_CRASHES && causes.every(isCrash)) return false;
      counts.set(chatId, { total: total + 1, toCrashes: toCrashes + Number(causes.some(isCrash)) });
      return true;
    },
    reset: (chatId: ChatId) => void counts.delete(chatId),
  };
};
