import type { Options } from "@anthropic-ai/claude-agent-sdk";
import type { AgentWorkspace } from "@starlight/core";
import { Option } from "effect";
import { sandboxedCommandOf } from "./actions.ts";
import { openSandbox, SANDBOX_INSTRUCTIONS } from "./sandbox.ts";

interface CommandPolicy {
  readonly options: Pick<Options, "env" | "sandbox">;
  readonly instructions: ReadonlyArray<string>;
  readonly sandboxedCommandOf: typeof sandboxedCommandOf;
  readonly close: () => Promise<void>;
}

const unrestricted: CommandPolicy = {
  options: {},
  instructions: [],
  sandboxedCommandOf: () => Option.none(),
  close: () => Promise.resolve(),
};

const openSandboxed = async (workspace: AgentWorkspace): Promise<CommandPolicy> => {
  const { options, remove } = await openSandbox(workspace);
  return { options, instructions: [SANDBOX_INSTRUCTIONS], sandboxedCommandOf, close: remove };
};

export const openCommandPolicy = async (workspace: AgentWorkspace) =>
  workspace.unrestricted ? unrestricted : openSandboxed(workspace);
