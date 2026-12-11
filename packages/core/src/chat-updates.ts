import {
  type ChatId,
  type GenerationEnded,
  MCP_SERVER_NAMES,
  type ChatMessage,
  isUpdate,
  type MessagePart,
  type ProcessEnded,
  type PullRequestMerged,
  type UpdatePart,
} from "@starlight/contracts";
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

const mergeText = ({ number, target, by }: PullRequestMerged) =>
  by === "User"
    ? `The user merged pull request #${number} into ${target}.`
    : `Pull request #${number} was merged into ${target}.`;

const generationText = ({ server, kind, task, result }: GenerationEnded) => {
  const generated = `${MCP_SERVER_NAMES[server]}’s ${kind} (task ID: ${task})`;
  return result._tag === "Ready"
    ? `${generated} is ready and shown in the chat.`
    : `${generated} failed: ${result.message}.`;
};

const textOf = (update: UpdatePart) => {
  switch (update._tag) {
    case "ProcessEnded":
      return endingText(update);
    case "GenerationEnded":
      return generationText(update);
    case "PullRequestMerged":
      return mergeText(update);
  }
};

export const updateText = (update: UpdatePart) => starlightUpdate(textOf(update));

const FROM_AGENT: ReadonlySet<MessagePart["_tag"]> = new Set([
  "Text",
  "Thinking",
  "Tool",
  "Subagent",
  "Image",
]);

const isSetup = (part: MessagePart) => part._tag === "Tool" && part.action === "Setup";

export const isFromAgent = ({ role, parts }: ChatMessage) =>
  role === "assistant" && parts.some((part) => FROM_AGENT.has(part._tag) && !isSetup(part));

export const undeliveredUpdates = (messages: ReadonlyArray<ChatMessage>) =>
  messages.slice(messages.findLastIndex(isFromAgent) + 1).filter(isUpdate);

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
