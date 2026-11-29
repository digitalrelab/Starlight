import { spawn } from "node:child_process";
import { setTimeout } from "node:timers/promises";
import {
  type CanUseTool,
  type EffortLevel,
  type HookCallback,
  type Options,
  type SDKMessage,
  type SDKUserMessage,
  startup,
} from "@anthropic-ai/claude-agent-sdk";
import type { ModelChoice } from "@starlight/contracts";
import {
  type AgentContent,
  agentInstructionsFor,
  type AgentToolkit,
  type AgentWorkspace,
} from "@starlight/core";
import { Effect, Option } from "effect";
import { isCoding } from "#adapters/agent.ts";
import { makeStop } from "#adapters/stop-process.ts";
import { actionOf, WEB_SEARCH, WORKSPACE_TOOLS } from "./actions.ts";
import { isEffort } from "./models.ts";
import { ALLOWED_TOOLS, isStarlightTool, makeToolServer } from "./tools.ts";

const INTERRUPT_TIMEOUT_MS = 2000;

type MessageContent = SDKUserMessage["message"]["content"];

const toMessageContent = (prompt: ReadonlyArray<AgentContent>): MessageContent =>
  prompt.map((item) =>
    item._tag === "Text"
      ? { type: "text", text: item.text }
      : { type: "image", source: { type: "base64", media_type: item.mediaType, data: item.data } },
  );

const createInput = () => {
  const pending: Array<SDKUserMessage> = [];
  let wake = () => {};
  let ended = false;
  return {
    push: (content: MessageContent) => {
      pending.push({ type: "user", message: { role: "user", content }, parent_tool_use_id: null });
      wake();
    },
    end: () => {
      ended = true;
      wake();
    },
    messages: (async function* () {
      for (;;) {
        const next = pending.shift();
        if (next) yield next;
        else if (ended) return;
        else await new Promise<void>((resolve) => (wake = resolve));
      }
    })(),
  };
};

export const setupKey = Option.match({
  onNone: () => "",
  onSome: ({ folders, coding }: AgentWorkspace) => JSON.stringify([folders, coding]),
});

const systemPromptFor = (workspace: Option.Option<AgentWorkspace>): NonNullable<Options["systemPrompt"]> => {
  const instructions = agentInstructionsFor(workspace);
  return isCoding(workspace)
    ? { type: "preset", preset: "claude_code", append: instructions, snapshot: false }
    : { type: "custom", prompt: instructions, snapshot: false };
};

const REFUSED = { behavior: "deny", message: "This wasn't allowed." } as const;

export const openSession = async (
  executable: string,
  workingDirectory: string,
  resume: string | undefined,
  initial: Option.Option<AgentWorkspace>,
) => {
  const input = createInput();
  let workspace = Option.none<AgentWorkspace>();

  const directories = new Map<string, string>();

  const review: HookCallback = async (event) => {
    if (event.hook_event_name !== "PreToolUse" || event.tool_name === "Read") return {};
    const allowed = isStarlightTool(event.tool_name) || event.tool_name === WEB_SEARCH;
    const decision = allowed ? "allow" : "ask";
    if (decision === "ask") directories.set(event.tool_use_id, event.cwd);
    return { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: decision } };
  };

  const canUseTool: CanUseTool = async (name, toolInput, { toolUseID }) => {
    const directory = directories.get(toolUseID);
    directories.delete(toolUseID);
    const action = actionOf(name, toolInput, directory);
    if (Option.isNone(workspace) || Option.isNone(action)) return REFUSED;
    const allowed = await Effect.runPromise(workspace.value.approve(action.value, toolUseID));
    return allowed ? { behavior: "allow", updatedInput: toolInput } : REFUSED;
  };

  const permissions = Option.match(initial, {
    onNone: () => ({
      cwd: workingDirectory,
      tools: [WEB_SEARCH],
      allowedTools: [...ALLOWED_TOOLS, WEB_SEARCH],
      permissionMode: "dontAsk" as const,
    }),
    onSome: ({ directory, folders }) => ({
      cwd: directory,
      additionalDirectories: [...folders],
      tools: [...WORKSPACE_TOOLS, WEB_SEARCH],
      permissionMode: "default" as const,
      canUseTool,
      hooks: { PreToolUse: [{ hooks: [review] }] },
    }),
  });

  let stopChild = async (ask: () => void) => ask();
  const warm = await startup({
    options: {
      spawnClaudeCodeProcess: ({ command, args, cwd, env, signal }) => {
        const spawned = spawn(command, args, { cwd, env, signal, stdio: ["pipe", "pipe", "ignore"] });
        stopChild = makeStop(spawned);
        return spawned;
      },
      pathToClaudeCodeExecutable: executable,
      ...permissions,
      systemPrompt: systemPromptFor(initial),
      settingSources: [],
      settings: {
        attribution: { commit: "", pr: "", sessionUrl: false },
        autoMemoryEnabled: false,
      },
      includePartialMessages: true,
      thinking: { type: "adaptive", display: "summarized" },
      ...(resume === undefined ? {} : { resume }),
    },
  });
  const query = warm.query(input.messages);
  const tools = makeToolServer();
  let id = resume;
  let model: string | undefined;
  let effort: EffortLevel | null | undefined;

  const close = () => {
    input.end();
    query.close();
  };

  return {
    setup: setupKey(initial),
    models: () => query.supportedModels(),
    usage: () => query.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET({ skipBehaviors: true }),
    get id() {
      return id;
    },
    async *turn(
      prompt: ReadonlyArray<AgentContent>,
      choice: ModelChoice,
      toolkit: AgentToolkit,
      current: Option.Option<AgentWorkspace>,
    ): AsyncGenerator<SDKMessage> {
      workspace = current;
      directories.clear();
      if (choice.model !== model) {
        await query.setModel(choice.model);
        model = choice.model;
      }
      const level = choice.effort !== null && isEffort(choice.effort) ? choice.effort : null;
      if (level !== effort) {
        await query.applyFlagSettings({ effortLevel: level });
        effort = level;
      }
      await tools.use(query, toolkit);
      input.push(toMessageContent(prompt));
      for (;;) {
        const { value, done } = await query.next();
        if (done) throw new Error("Claude Code stopped before replying.");
        if (value.type === "system" && value.subtype === "init") id = value.session_id;
        yield value;
        if (value.type === "result") return;
      }
    },
    stop: async () => {
      await Promise.race([query.interrupt(), setTimeout(INTERRUPT_TIMEOUT_MS)]).catch(() => {});
      await stopChild(close);
    },
    close,
  };
};

export type Session = Awaited<ReturnType<typeof openSession>>;
