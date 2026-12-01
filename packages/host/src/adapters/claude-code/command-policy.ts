import type { Options } from "@anthropic-ai/claude-agent-sdk";
import type { AgentCommand } from "@starlight/contracts";
import type { AgentWorkspace } from "@starlight/core";
import { Option } from "effect";
import type { sandboxedCommandOf } from "./actions.ts";
import { openSandbox } from "./sandbox.ts";

interface CommandPolicy {
  readonly options: Pick<Options, "env" | "sandbox">;
  readonly instructions: ReadonlyArray<string>;
  readonly sandboxedCommandOf: typeof sandboxedCommandOf;
  readonly onSandboxedCommand: (command: AgentCommand) => void;
  readonly close: () => Promise<void>;
}

const UNRESTRICTED: Omit<CommandPolicy, "options"> = {
  instructions: [],
  sandboxedCommandOf: () => Option.none(),
  onSandboxedCommand: () => {},
  close: () => Promise.resolve(),
};

export const openCommandPolicy = async (
  workspace: AgentWorkspace,
  env: NodeJS.ProcessEnv,
): Promise<CommandPolicy> =>
  workspace.unrestricted ? { ...UNRESTRICTED, options: { env } } : openSandbox(workspace, env);
