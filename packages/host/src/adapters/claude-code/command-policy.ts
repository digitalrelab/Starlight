import type { Options } from "@anthropic-ai/claude-agent-sdk";
import type { AgentCommand } from "@starlight/contracts";
import type { AgentWorkspace } from "@starlight/core";
import { Option } from "effect";
import { byPlatform } from "#adapters/by-platform.ts";
import type { sandboxedCommandOf } from "./actions.ts";
import { openSandbox } from "./sandbox.ts";

interface CommandPolicy {
  readonly options: Pick<Options, "env" | "sandbox">;
  readonly instructions: ReadonlyArray<string>;
  readonly sandboxedCommandOf: typeof sandboxedCommandOf;
  readonly onSandboxedCommand: (command: AgentCommand) => void;
  readonly close: () => Promise<void>;
}

const HAS_SANDBOX = byPlatform({ darwin: true, win32: false });

const UNSANDBOXED: Omit<CommandPolicy, "options"> = {
  instructions: [],
  sandboxedCommandOf: () => Option.none(),
  onSandboxedCommand: () => {},
  close: () => Promise.resolve(),
};

export const openCommandPolicy = async (
  workspace: AgentWorkspace,
  env: NodeJS.ProcessEnv,
): Promise<CommandPolicy> =>
  workspace.unrestricted || !HAS_SANDBOX ? { ...UNSANDBOXED, options: { env } } : openSandbox(workspace, env);
