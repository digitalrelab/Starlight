import type { AgentAction } from "@starlight/contracts";
import { Effect, Option } from "effect";
import type { AgentWorkspace } from "@starlight/core";
import type { Answerer } from "./app-server.ts";
import type { FileChange } from "./protocol.ts";

const SHELL = /^\/bin\/(?:zsh|bash|sh) -lc (?:'([^']*)'|([\w./-]+))$/;

const ALLOWED = { decision: "accept" };
const REFUSED = { decision: "decline" };

export const commandAction = (command: string, directory: string): AgentAction => {
  const shell = SHELL.exec(command);
  return { _tag: "Command", command: shell?.[1] ?? shell?.[2] ?? command, directory };
};

export const editAction = (changes: ReadonlyArray<FileChange>): AgentAction => ({
  _tag: "Edit",
  files: changes.flatMap(({ path, kind }) => [path, ...(kind.move_path === null ? [] : [kind.move_path])]),
  changes: changes
    .map(({ path, kind, diff }) => {
      if (changes.length === 1) return diff;
      return `${kind.move_path === null ? path : `${path} → ${kind.move_path}`}\n${diff}`;
    })
    .join("\n"),
});

export const answerApprovals =
  (
    threadId: string,
    workspace: Option.Option<AgentWorkspace>,
    edits: ReadonlyMap<string, AgentAction>,
  ): Answerer =>
  (request) => {
    if (request.method === "item/tool/call" || request.params.threadId !== threadId) return undefined;
    const action =
      request.method === "item/fileChange/requestApproval"
        ? edits.get(request.params.itemId)
        : request.params.kind === "command" && request.params.command !== null && request.params.cwd !== null
          ? commandAction(request.params.command, request.params.cwd)
          : undefined;
    if (!action || Option.isNone(workspace)) return Promise.resolve(REFUSED);
    return Effect.runPromise(workspace.value.approve(action)).then((allowed) =>
      allowed ? ALLOWED : REFUSED,
    );
  };
