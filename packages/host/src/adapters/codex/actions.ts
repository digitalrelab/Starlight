import type { AgentAction } from "@starlight/contracts";
import type { AgentWorkspace } from "@starlight/core";
import { Effect, Option } from "effect";
import type { Answerer } from "./app-server.ts";
import type { FileChange, ServerRequest } from "./protocol.ts";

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

type ApprovalRequest = Exclude<ServerRequest, { readonly method: "item/tool/call" }>;

const requestedAction = (
  request: ApprovalRequest,
  edits: ReadonlyMap<string, AgentAction>,
): AgentAction | undefined => {
  if (request.method === "item/fileChange/requestApproval") return edits.get(request.params.itemId);
  const { kind, command, cwd } = request.params;
  if (command === null || cwd === null || (kind !== null && kind !== "command")) return undefined;
  return commandAction(command, cwd);
};

export const answerApprovals =
  (
    threadId: string,
    workspace: Option.Option<AgentWorkspace>,
    edits: ReadonlyMap<string, AgentAction>,
  ): Answerer =>
  (request) => {
    if (request.method === "item/tool/call" || request.params.threadId !== threadId) return undefined;
    const action = requestedAction(request, edits);
    if (!action || Option.isNone(workspace)) return Promise.resolve(REFUSED);
    return Effect.runPromise(workspace.value.approve(action)).then((allowed) =>
      allowed ? ALLOWED : REFUSED,
    );
  };
