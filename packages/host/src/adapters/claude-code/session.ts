import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout } from "node:timers/promises";
import {
  type CanUseTool,
  type EffortLevel,
  type HookCallback,
  type SDKMessage,
  type SDKUserMessage,
  startup,
} from "@anthropic-ai/claude-agent-sdk";
import type { ModelChoice } from "@starlight/contracts";
import type { AgentToolkit, AgentWorkspace } from "@starlight/core";
import { Effect, Option } from "effect";
import { instructionsFor, setupKey } from "#adapters/agent.ts";
import { actionOf, WORKSPACE_TOOLS } from "./actions.ts";
import { isEffort } from "./models.ts";
import { ALLOWED_TOOLS, isStarlightTool, makeToolServer } from "./tools.ts";

const INTERRUPT_TIMEOUT_MS = 2000;
const EXIT_TIMEOUT_MS = 10_000;

const createInput = () => {
  const pending: Array<SDKUserMessage> = [];
  let wake = () => {};
  let ended = false;
  return {
    push: (text: string) => {
      pending.push({ type: "user", message: { role: "user", content: text }, parent_tool_use_id: null });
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

const REFUSED = { behavior: "deny", message: "The user didn't allow this." } as const;

const review: HookCallback = async (input) =>
  input.hook_event_name !== "PreToolUse" || input.tool_name === "Read"
    ? {}
    : {
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: isStarlightTool(input.tool_name) ? "allow" : "ask",
        },
      };

export const openSession = async (
  executable: string,
  workingDirectory: string,
  resume: string | undefined,
  initial: Option.Option<AgentWorkspace>,
) => {
  const input = createInput();
  let workspace = Option.none<AgentWorkspace>();

  const canUseTool: CanUseTool = async (name, toolInput) => {
    if (Option.isNone(workspace)) return REFUSED;
    const { directory, approve } = workspace.value;
    const action = actionOf(name, toolInput, directory);
    if (Option.isNone(action) || !(await Effect.runPromise(approve(action.value)))) return REFUSED;
    return { behavior: "allow", updatedInput: toolInput };
  };

  const permissions = Option.match(initial, {
    onNone: () => ({
      cwd: workingDirectory,
      tools: [],
      allowedTools: ALLOWED_TOOLS,
      permissionMode: "dontAsk" as const,
    }),
    onSome: ({ directory, folders }) => ({
      cwd: directory,
      additionalDirectories: [...folders],
      tools: WORKSPACE_TOOLS,
      permissionMode: "default" as const,
      canUseTool,
      hooks: { PreToolUse: [{ hooks: [review] }] },
    }),
  });

  let child: ChildProcess | undefined;
  let exited: Promise<unknown> = Promise.resolve();
  const warm = await startup({
    options: {
      spawnClaudeCodeProcess: ({ command, args, cwd, env, signal }) => {
        const spawned = spawn(command, args, { cwd, env, signal, stdio: ["pipe", "pipe", "ignore"] });
        child = spawned;
        exited = once(spawned, "exit").catch(() => {});
        return spawned;
      },
      pathToClaudeCodeExecutable: executable,
      ...permissions,
      systemPrompt: instructionsFor(initial),
      settingSources: [],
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
      prompt: string,
      choice: ModelChoice,
      toolkit: Option.Option<AgentToolkit>,
      current: Option.Option<AgentWorkspace>,
    ): AsyncGenerator<SDKMessage> {
      workspace = current;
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
      input.push(prompt);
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
      close();
      await Promise.race([exited, setTimeout(EXIT_TIMEOUT_MS)]);
      child?.kill("SIGKILL");
      await exited;
    },
    close,
  };
};

export type Session = Awaited<ReturnType<typeof openSession>>;
