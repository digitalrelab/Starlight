import { type AgentAction, localRef } from "@starlight/contracts";
import type { AgentWorkspace, FileEdit, WebLookup } from "@starlight/core";
import { Effect, Option } from "effect";
import { hunksOf, wholeFile } from "#adapters/hunks.ts";
import type { Answerer } from "./app-server.ts";
import type { FileChange, ServerRequest, WebSearchAction } from "./protocol.ts";
import type { Subagents } from "./subagents.ts";

const SHELL = /^\/bin\/(?:zsh|bash|sh) -lc (.+)$/s;
const QUOTED = /'([^']*)'|"((?:[^"\\$`]|\\["\\$`])*)"|([\w./:@+-]+)/gy;

const ALLOWED = { decision: "accept" };
const REFUSED = { decision: "decline" };

const scriptIn = (command: string) => {
  const argument = SHELL.exec(command)?.[1];
  if (argument === undefined) return command;
  const pieces = [...argument.matchAll(QUOTED)];
  if (pieces.map(([piece]) => piece).join("") !== argument) return command;
  const script = pieces.map(([, single, double, bare]) => single ?? double?.replace(/\\(.)/g, "$1") ?? bare);
  return script.join("") || command;
};

export const webLookupOf = (action: WebSearchAction | null): WebLookup => {
  if (action?.url) return { _tag: "Page", url: action.url };
  return { _tag: "Search", queries: action?.queries ?? (action?.query ? [action.query] : []) };
};

export const commandAction = (command: string, directory: string): AgentAction => ({
  _tag: "Command",
  command: scriptIn(command),
  directory,
});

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

const HUNK_HEADER = /^@@.*\n/m;

const hunksIn = ({ kind, diff }: FileChange) => {
  switch (kind.type) {
    case "add":
      return wholeFile("+", diff);
    case "delete":
      return wholeFile("-", diff);
    default:
      return hunksOf(
        diff
          .split(HUNK_HEADER)
          .slice(1)
          .map((lines) => lines.split("\n")),
      );
  }
};

export const editsOf = (changes: ReadonlyArray<FileChange>): ReadonlyArray<FileEdit> =>
  changes.map((change) => ({
    ref: localRef(change.kind.move_path ?? change.path),
    hunks: hunksIn(change),
  }));

type ApprovalRequest = Extract<
  ServerRequest,
  { readonly method: "item/commandExecution/requestApproval" | "item/fileChange/requestApproval" }
>;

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
    stepOf: Subagents["stepOf"],
    workspace: Option.Option<AgentWorkspace>,
    edits: ReadonlyMap<string, AgentAction>,
  ): Answerer =>
  (request, signal) => {
    if (request.method === "item/tool/call" || request.method === "item/tool/requestUserInput")
      return undefined;
    const step = stepOf(request.params.threadId, request.params.itemId);
    if (!step) return undefined;
    const action = requestedAction(request, edits);
    if (!action || Option.isNone(workspace)) return Promise.resolve(REFUSED);
    return Effect.runPromise(workspace.value.approve(action, step), { signal }).then((allowed) =>
      allowed ? ALLOWED : REFUSED,
    );
  };
