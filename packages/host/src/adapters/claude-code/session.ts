import { spawn } from "node:child_process";
import { randomUUID, type UUID } from "node:crypto";
import { setTimeout } from "node:timers/promises";
import {
  type CanUseTool,
  type EffortLevel,
  type HookCallback,
  type HookCallbackMatcher,
  type Options,
  type Query,
  type SDKMessage,
  type SDKResultMessage,
  type SDKUserMessage,
  startup,
} from "@anthropic-ai/claude-agent-sdk";
import type { ModelChoice } from "@starlight/contracts";
import {
  type AgentContent,
  agentInstructionsFor,
  type AgentMessage,
  type AgentToolkit,
  AgentTurnFailed,
  type AgentWorkspace,
  continuationOf,
  subagentInstructionsFor,
} from "@starlight/core";
import { Effect, Option } from "effect";
import { isCoding, startedBy } from "#adapters/agent.ts";
import { agentEnv } from "#adapters/shell.ts";
import { makeStop } from "#adapters/stop-process.ts";
import {
  actionOf,
  RUN_COMMAND,
  runsInBackground,
  SEARCH_TOOLS,
  START_SUBAGENT,
  WORKSPACE_TOOLS,
} from "./actions.ts";
import { openCommandPolicy } from "./command-policy.ts";
import { makePendingEdits } from "./edits.ts";
import { decide, refuse } from "./hook-decisions.ts";
import { isEffort } from "./models.ts";
import { projectInstructionsFor } from "./project-instructions.ts";
import { ASK_USER, questionHook } from "./questions.ts";
import { CAUSE_SEPARATOR, failureOf, hasOverflowed, STOPPED, turnFailed } from "./result.ts";
import {
  briefingHook,
  refusalOf,
  SUBAGENT_INSTRUCTIONS,
  SUBAGENT_LIMITS,
  SUBAGENT_TASK,
} from "./subagents.ts";
import { isStarlightTool, makeToolServer } from "./tools.ts";

const ANSWER_TIMEOUT_MS = 2000;

const COMPACT_COMMAND =
  "/compact Keep the user's requests, rules and decisions, and what's done so far. Leave out large file contents and command output.";

const SESSION_ENV = {
  CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: undefined,
  CLAUDE_CODE_EMIT_SESSION_STATE_EVENTS: "1",
};

const FOREGROUND_COMMANDS = "Leave out run_in_background. Use start_process for work that keeps running.";

const isIdle = (message: SDKMessage) =>
  message.type === "system" && message.subtype === "session_state_changed" && message.state === "idle";

const answerTo = <Answer>(request: Promise<Answer>) =>
  Promise.race([request, setTimeout(ANSWER_TIMEOUT_MS, undefined)]).catch(() => undefined);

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
    push: (content: MessageContent, options: Pick<SDKUserMessage, "uuid" | "priority"> = {}) => {
      pending.push({
        type: "user",
        message: { role: "user", content },
        parent_tool_use_id: null,
        ...options,
      });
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
  onSome: ({ directory, gitDirectories, unrestricted }: AgentWorkspace) =>
    JSON.stringify([directory, gitDirectories, unrestricted]),
});

const systemPromptFor = (
  workspace: Option.Option<AgentWorkspace>,
  extraInstructions: ReadonlyArray<string>,
): NonNullable<Options["systemPrompt"]> => {
  const instructions = [agentInstructionsFor(workspace), ...extraInstructions].join("\n\n");
  return isCoding(workspace)
    ? { type: "preset", preset: "claude_code", append: instructions, snapshot: false }
    : { type: "custom", prompt: instructions, snapshot: false };
};

interface SteerReceived {
  readonly type: "steer_received";
  readonly id: string;
}

interface ToolRunning {
  readonly type: "tool_running";
  readonly id: string;
}

interface CompactionMeasured {
  readonly type: "compaction_measured";
  readonly before: number;
  readonly after: number;
}

export type SessionMessage = SDKMessage | SteerReceived | ToolRunning | CompactionMeasured;

const REFUSED = { behavior: "deny", message: "This wasn't allowed." } as const;

const isAllowed = (approval: Effect.Effect<boolean>, signal: AbortSignal) =>
  Effect.runPromise(
    Effect.catchCause(approval, (cause) => Effect.as(Effect.logError("An approval failed", cause), false)),
    { signal },
  ).catch(() => false);

export const openSession = async (
  executable: string,
  workingDirectory: string,
  resume: string | undefined,
  initial: Option.Option<AgentWorkspace>,
) => {
  const input = createInput();
  let workspace = Option.none<AgentWorkspace>();
  let toolkit: AgentToolkit | undefined;
  let onToolRunning: (toolUseId: string) => void = () => {};

  const directories = new Map<string, string>();
  const pendingEdits = makePendingEdits();
  const tools = makeToolServer();

  const env = await Effect.runPromise(agentEnv);
  const commandPolicy = Option.isSome(initial) ? await openCommandPolicy(initial.value, env) : undefined;
  const commandInstructions = commandPolicy?.instructions ?? [];
  const projectInstructions = await projectInstructionsFor(initial);

  const runningHook = {
    hooks: [
      async (event) => {
        if (event.hook_event_name === "PreToolUse") onToolRunning(event.tool_use_id);
        return {};
      },
    ],
  } satisfies HookCallbackMatcher;

  const review: HookCallback = async (event, _toolUseId, { signal }) => {
    if (
      event.hook_event_name !== "PreToolUse" ||
      event.tool_name === "Read" ||
      event.tool_name === ASK_USER
    ) {
      return {};
    }
    const { tool_name: name, tool_input: toolInput, tool_use_id: toolUseId, cwd } = event;
    if (name === START_SUBAGENT) {
      const refusal = refusalOf(toolInput, event.agent_id);
      return refusal === undefined ? decide("allow") : refuse(refusal);
    }
    if (name === RUN_COMMAND && runsInBackground(toolInput)) return refuse(FOREGROUND_COMMANDS);
    if (isStarlightTool(name)) tools.recordCaller(toolUseId, event.agent_id);
    if (isStarlightTool(name) || SEARCH_TOOLS.includes(name)) return decide("allow");
    directories.set(toolUseId, cwd);
    const command = commandPolicy?.sandboxedCommandOf(name, toolInput, cwd) ?? Option.none();
    if (Option.isNone(command)) return decide("ask");
    const step = { id: toolUseId, ...startedBy(event.agent_id) };
    const allowed =
      Option.isSome(workspace) &&
      (await isAllowed(workspace.value.approveSandboxed(command.value, step), signal));
    if (!allowed) return decide("deny");
    commandPolicy?.onSandboxedCommand(command.value);
    return {};
  };

  const canUseTool: CanUseTool = async (name, toolInput, { toolUseID, agentID, signal }) => {
    const directory = directories.get(toolUseID);
    directories.delete(toolUseID);
    const action = actionOf(name, toolInput, directory);
    if (Option.isNone(workspace) || Option.isNone(action)) return REFUSED;
    const step = { id: toolUseID, ...startedBy(agentID) };
    const allowed = await isAllowed(workspace.value.approve(action.value, step), signal);
    return allowed ? { behavior: "allow", updatedInput: toolInput } : REFUSED;
  };

  const asking = questionHook(() => {
    if (!toolkit) throw new Error("Claude asked a question before its turn started.");
    return toolkit;
  });

  const preToolUse = [runningHook, asking, { hooks: [review], onFailure: "block" as const }];

  const permissions = Option.match(initial, {
    onNone: () => ({
      env,
      cwd: workingDirectory,
      tools: [...SEARCH_TOOLS, ASK_USER],
      hooks: { PreToolUse: preToolUse },
    }),
    onSome: (opened) => ({
      cwd: opened.directory,
      tools: [...WORKSPACE_TOOLS, ...SEARCH_TOOLS, ASK_USER],
      hooks: {
        PreToolUse: preToolUse,
        PostToolUse: [pendingEdits.hook],
        SubagentStart: [
          briefingHook([subagentInstructionsFor(opened), ...commandInstructions, ...projectInstructions]),
        ],
      },
      ...commandPolicy?.options,
    }),
  });

  let stopChild: ReturnType<typeof makeStop> | undefined;
  let kill = () => {};
  const warm = await startup({
    options: {
      spawnClaudeCodeProcess: ({ command, args, cwd, env: sessionEnv, signal }) => {
        const spawned = spawn(command, args, {
          cwd,
          env: { ...sessionEnv, ...SESSION_ENV, ...SUBAGENT_LIMITS },
          signal,
          stdio: ["pipe", "pipe", "ignore"],
        });
        stopChild = makeStop(spawned);
        kill = () => void spawned.kill("SIGKILL");
        spawned.once("close", () => void commandPolicy?.close());
        return spawned;
      },
      pathToClaudeCodeExecutable: executable,
      permissionMode: "default",
      canUseTool,
      ...permissions,
      systemPrompt: systemPromptFor(initial, [
        ...commandInstructions,
        ...(Option.isSome(initial) ? [SUBAGENT_INSTRUCTIONS] : []),
        ...projectInstructions,
      ]),
      settingSources: [],
      strictMcpConfig: true,
      settings: {
        attribution: { commit: "", pr: "", sessionUrl: false },
        autoMemoryEnabled: false,
      },
      includePartialMessages: true,
      extraArgs: { "replay-user-messages": null },
      thinking: { type: "adaptive", display: "summarized" },
      ...(resume === undefined ? {} : { resume }),
    },
  }).catch(async (error: unknown) => {
    if (!stopChild) await commandPolicy?.close();
    throw error;
  });
  const query = warm.query(input.messages);
  const interrupt: (options: { readonly cancelQueued: true }) => ReturnType<Query["interrupt"]> =
    query.interrupt.bind(query);
  let id = resume;
  let model: string | undefined;
  let effort: EffortLevel | null | undefined;
  let contextLimit: number | undefined;
  let steerable = false;
  let stopped = false;
  let held: Array<AgentMessage> | undefined;
  const unread = new Map<UUID, AgentMessage>();
  const foreground = new Map<string, string>();

  const trackSubagents = (message: SDKMessage) => {
    if (message.type !== "system") return;
    if (message.subtype === "task_started") {
      const {
        task_type: type,
        task_id: taskId,
        tool_use_id: toolUseId,
        is_backgrounded: backgrounded,
      } = message;
      if (type === SUBAGENT_TASK && toolUseId !== undefined && !backgrounded)
        foreground.set(taskId, toolUseId);
    } else if (
      message.subtype === "task_notification" ||
      (message.subtype === "task_updated" && message.patch.is_backgrounded)
    ) {
      foreground.delete(message.task_id);
    }
  };

  const next = async () => {
    const { value, done } = await query.next();
    if (done) throw new Error(STOPPED);
    if (value.type === "system" && value.subtype === "init") id = value.session_id;
    trackSubagents(value);
    return value;
  };

  const measureContext = () => answerTo(query.getContextUsage({ detail: "summary" }));

  const send: typeof input.push = (content, options) => {
    if (stopped) throw new Error(STOPPED);
    input.push(content, options);
  };

  const sendSteer = (message: AgentMessage) => {
    const uuid = randomUUID();
    unread.set(uuid, message);
    send(toMessageContent(message.content), { uuid, priority: "next" });
  };

  const prepare = async (
    choice: ModelChoice,
    turnToolkit: AgentToolkit,
    current: Option.Option<AgentWorkspace>,
  ) => {
    workspace = current;
    toolkit = turnToolkit;
    directories.clear();
    pendingEdits.clear();
    if (choice.model !== model) {
      await query.setModel(choice.model);
      model = choice.model;
    }
    const level = choice.effort !== null && isEffort(choice.effort) ? choice.effort : null;
    if (level !== effort) {
      await query.applyFlagSettings({ effortLevel: level });
      effort = level;
    }
    await tools.use(query, turnToolkit);
  };

  async function* compact(): AsyncGenerator<SessionMessage, string | undefined> {
    send(COMPACT_COMMAND);
    let before: number | undefined;
    let problem: string | undefined;
    for (;;) {
      const message = await next();
      if (message.type === "system") {
        if (message.subtype === "status") problem = message.compact_error ?? problem;
        if (message.subtype === "compact_boundary") before = message.compact_metadata.pre_tokens;
        yield message;
      }
      if (message.type !== "result") continue;
      if (before === undefined) return problem ?? failureOf(message);
      const usage = await measureContext();
      if (usage && usage.totalTokens < before) {
        yield { type: "compaction_measured", before, after: usage.totalTokens };
      }
      return undefined;
    }
  }

  async function* recover(
    overflow: SDKResultMessage,
    request: ReadonlyArray<AgentContent>,
  ): AsyncGenerator<SessionMessage> {
    Effect.runFork(Effect.logWarning("Claude Code's context overflowed", overflow.terminal_reason));
    held = [];
    const problem = yield* compact();
    if (problem !== undefined) {
      const message = [failureOf(overflow), problem].join(CAUSE_SEPARATOR);
      throw new AgentTurnFailed({ message, contextFull: true });
    }
    send(toMessageContent(continuationOf(request)));
    held.forEach(sendSteer);
    held = undefined;
  }

  const close = () => {
    input.end();
    query.close();
  };

  return {
    setup: setupKey(initial),
    takeEdits: pendingEdits.take,
    models: () => query.supportedModels(),
    usage: () => query.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET({ skipBehaviors: true }),
    get id() {
      return id;
    },
    get contextLimit() {
      return contextLimit;
    },
    async *turn(
      turnId: string,
      prompt: ReadonlyArray<AgentContent>,
      choice: ModelChoice,
      toolkit: AgentToolkit,
      current: Option.Option<AgentWorkspace>,
      announceRunning: (toolUseId: string) => void,
    ): AsyncGenerator<SessionMessage> {
      onToolRunning = announceRunning;
      await prepare(choice, toolkit, current);
      contextLimit = (await measureContext())?.maxTokens;
      const request = [...prompt];
      let overflow: SDKResultMessage | undefined;
      let recovered = false;
      let answered = false;
      send(toMessageContent(prompt), { uuid: turnId as UUID });
      steerable = true;
      for (;;) {
        const value = await next();
        const uuid = value.type === "user" ? value.uuid : undefined;
        const received = uuid && unread.get(uuid);
        if (received) {
          unread.delete(uuid);
          request.push(...received.content);
          yield { type: "steer_received", id: received.id };
        } else if (value.type === "result" && !recovered && hasOverflowed(value)) {
          overflow = value;
        } else {
          yield value;
        }
        if (value.type === "result") answered = true;
        if (!answered || !isIdle(value) || unread.size > 0) continue;
        if (!overflow || recovered) {
          steerable = false;
          return;
        }
        recovered = true;
        answered = false;
        yield* recover(overflow, request);
      }
    },
    async *compact(
      choice: ModelChoice,
      toolkit: AgentToolkit,
      current: Option.Option<AgentWorkspace>,
    ): AsyncGenerator<SessionMessage> {
      await prepare(choice, toolkit, current);
      const problem = yield* compact();
      if (problem !== undefined) throw turnFailed(problem);
    },
    steer: async (message: AgentMessage) => {
      if (!steerable) return;
      const running = [...foreground.values()];
      if (running.length > 0)
        await answerTo(Promise.all(running.map((toolUseId) => query.backgroundTasks(toolUseId))));
      if (!steerable) return;
      if (held) held.push(message);
      else sendSteer(message);
    },
    stop: async () => {
      steerable = false;
      stopped = true;
      const receipt = await answerTo(interrupt({ cancelQueued: true }));
      const cancelled = unread.size === 0 || receipt?.still_queued.length === 0;
      const ask = () => {
        close();
        if (!cancelled) kill();
      };
      if (stopChild) return stopChild(ask);
      ask();
      return true;
    },
    close,
  };
};

export type Session = Awaited<ReturnType<typeof openSession>>;
