import { spawn } from "node:child_process";
import { randomUUID, type UUID } from "node:crypto";
import { setTimeout } from "node:timers/promises";
import {
  type CanUseTool,
  type EffortLevel,
  type HookCallback,
  type Options,
  type Query,
  type SDKMessage,
  type SDKUserMessage,
  startup,
} from "@anthropic-ai/claude-agent-sdk";
import type { ModelChoice } from "@starlight/contracts";
import {
  type AgentContent,
  agentInstructionsFor,
  type AgentMessage,
  type AgentToolkit,
  type AgentWorkspace,
} from "@starlight/core";
import { Effect, Option } from "effect";
import { isCoding } from "#adapters/agent.ts";
import { makeStop } from "#adapters/stop-process.ts";
import { actionOf, sandboxedCommandOf, SEARCH_TOOLS, WORKSPACE_TOOLS } from "./actions.ts";
import { isEffort } from "./models.ts";
import { STOPPED } from "./result.ts";
import { openSandbox, SANDBOX_INSTRUCTIONS } from "./sandbox.ts";
import { ALLOWED_TOOLS, isStarlightTool, makeToolServer } from "./tools.ts";

const INTERRUPT_TIMEOUT_MS = 2000;

const NO_BACKGROUND_TASKS = { CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: "1" };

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
  onSome: ({ folders, gitDirectories, unrestricted }: AgentWorkspace) =>
    JSON.stringify([folders, gitDirectories, unrestricted]),
});

const systemPromptFor = (
  workspace: Option.Option<AgentWorkspace>,
  sandboxed: boolean,
): NonNullable<Options["systemPrompt"]> => {
  const shared = agentInstructionsFor(workspace);
  const instructions = sandboxed ? `${shared}\n\n${SANDBOX_INSTRUCTIONS}` : shared;
  return isCoding(workspace)
    ? { type: "preset", preset: "claude_code", append: instructions, snapshot: false }
    : { type: "custom", prompt: instructions, snapshot: false };
};

interface SteerReceived {
  readonly type: "steer_received";
  readonly id: string;
}

export type SessionMessage = SDKMessage | SteerReceived;

const REFUSED = { behavior: "deny", message: "This wasn't allowed." } as const;

const decide = (permissionDecision: "allow" | "ask" | "deny") =>
  ({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision } }) as const;

const isAllowed = (approval: Effect.Effect<boolean>) =>
  approval.pipe(
    Effect.catchCause((cause) => Effect.as(Effect.logError("An approval failed", cause), false)),
    Effect.runPromise,
  );

export const openSession = async (
  executable: string,
  workingDirectory: string,
  resume: string | undefined,
  initial: Option.Option<AgentWorkspace>,
) => {
  const input = createInput();
  let workspace = Option.none<AgentWorkspace>();

  const directories = new Map<string, string>();

  const sandbox =
    Option.isSome(initial) && !initial.value.unrestricted ? await openSandbox(initial.value) : undefined;

  const review: HookCallback = async (event) => {
    if (event.hook_event_name !== "PreToolUse" || event.tool_name === "Read") return {};
    const { tool_name: name, tool_input: toolInput, tool_use_id: toolUseId, cwd } = event;
    if (isStarlightTool(name) || SEARCH_TOOLS.includes(name)) return decide("allow");
    directories.set(toolUseId, cwd);
    const command = sandbox ? sandboxedCommandOf(name, toolInput, cwd) : Option.none();
    if (Option.isNone(command)) return decide("ask");
    const allowed =
      Option.isSome(workspace) && (await isAllowed(workspace.value.approveSandboxed(command.value)));
    return allowed ? {} : decide("deny");
  };

  const canUseTool: CanUseTool = async (name, toolInput, { toolUseID }) => {
    const directory = directories.get(toolUseID);
    directories.delete(toolUseID);
    const action = actionOf(name, toolInput, directory);
    if (Option.isNone(workspace) || Option.isNone(action)) return REFUSED;
    const allowed = await isAllowed(workspace.value.approve(action.value, toolUseID));
    return allowed ? { behavior: "allow", updatedInput: toolInput } : REFUSED;
  };

  const permissions = Option.match(initial, {
    onNone: () => ({
      cwd: workingDirectory,
      tools: SEARCH_TOOLS,
      allowedTools: [...ALLOWED_TOOLS, ...SEARCH_TOOLS],
      permissionMode: "dontAsk" as const,
    }),
    onSome: ({ directory, folders }) => ({
      cwd: directory,
      additionalDirectories: [...folders],
      tools: [...WORKSPACE_TOOLS, ...SEARCH_TOOLS],
      permissionMode: "default" as const,
      canUseTool,
      hooks: { PreToolUse: [{ hooks: [review] }] },
      ...sandbox?.options,
    }),
  });

  let stopChild = async (ask: () => void) => ask();
  let kill = () => {};
  const warm = await startup({
    options: {
      spawnClaudeCodeProcess: ({ command, args, cwd, env, signal }) => {
        const spawned = spawn(command, args, {
          cwd,
          env: { ...env, ...NO_BACKGROUND_TASKS },
          signal,
          stdio: ["pipe", "pipe", "ignore"],
        });
        stopChild = makeStop(spawned);
        kill = () => void spawned.kill("SIGKILL");
        spawned.once("close", () => void sandbox?.remove());
        return spawned;
      },
      pathToClaudeCodeExecutable: executable,
      ...permissions,
      systemPrompt: systemPromptFor(initial, sandbox !== undefined),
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
  });
  const query = warm.query(input.messages);
  const interrupt: (options: { readonly cancelQueued: true }) => ReturnType<Query["interrupt"]> =
    query.interrupt.bind(query);
  const tools = makeToolServer();
  let id = resume;
  let model: string | undefined;
  let effort: EffortLevel | null | undefined;
  let steerable = false;
  const unread = new Map<UUID, string>();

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
      turnId: string,
      prompt: ReadonlyArray<AgentContent>,
      choice: ModelChoice,
      toolkit: AgentToolkit,
      current: Option.Option<AgentWorkspace>,
    ): AsyncGenerator<SessionMessage> {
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
      input.push(toMessageContent(prompt), { uuid: turnId as UUID });
      steerable = true;
      for (;;) {
        const { value, done } = await query.next();
        if (done) throw new Error(STOPPED);
        if (value.type === "system" && value.subtype === "init") id = value.session_id;
        const uuid = value.type === "user" ? value.uuid : undefined;
        const received = uuid && unread.get(uuid);
        if (received) {
          unread.delete(uuid);
          yield { type: "steer_received", id: received };
        } else {
          yield value;
        }
        if (value.type === "result" && unread.size === 0) {
          steerable = false;
          return;
        }
      }
    },
    steer: ({ id: messageId, content }: AgentMessage) => {
      if (!steerable) return;
      const uuid = randomUUID();
      unread.set(uuid, messageId);
      input.push(toMessageContent(content), { uuid, priority: "next" });
    },
    stop: async () => {
      steerable = false;
      const receipt = await Promise.race([
        interrupt({ cancelQueued: true }),
        setTimeout(INTERRUPT_TIMEOUT_MS, undefined),
      ]).catch(() => undefined);
      const cancelled = unread.size === 0 || receipt?.still_queued.length === 0;
      await stopChild(() => {
        close();
        if (!cancelled) kill();
      });
    },
    close,
  };
};

export type Session = Awaited<ReturnType<typeof openSession>>;
