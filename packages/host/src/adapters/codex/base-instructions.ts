import { agentInstructionsFor, type AgentWorkspace, SUBAGENT_ROLE } from "@starlight/core";
import { Option } from "effect";
import { isCoding } from "#adapters/agent.ts";
import { delegationInstructions } from "#adapters/delegation.ts";
import type { ModelDetails } from "./catalog.ts";

const SANDBOX_INSTRUCTIONS =
  "If your commands run in a read-only sandbox without network access, run any command that changes files or uses the network with sandbox_permissions set to require_escalated, so Starlight asks the user to allow it. Do this the first time, without trying the sandbox. Never say the sandbox blocks something before you've asked this way.";

const SCRIPT_INSTRUCTIONS =
  "When a script calls one of Starlight's tools, the result is a string. Each image in it is a data URL on its own line: pass that line to image() in the same script, and the other lines to text().";

const PRECEDENCE_INSTRUCTIONS =
  "These instructions replace any earlier ones about your role, this project and your access to it.";

const DELEGATION_INSTRUCTIONS = delegationInstructions(
  "The user sees each task name as its title, so make it short and clear. Wait for your subagents before you finish. If you finish first, you'll get another turn when they're done: use their reports to finish your reply, without repeating what you've already said. If you don't have a tool to start subagents, do the work yourself.",
);

const SUBAGENT_INSTRUCTIONS = `If your identity is /root/ followed by a name, you're a subagent, and these rules replace any above that conflict with them:\n\n${SUBAGENT_ROLE} Never start other subagents. Do the work yourself.`;

export const baseInstructionsFor = (workspace: Option.Option<AgentWorkspace>, details: ModelDetails) =>
  [
    ...(isCoding(workspace) ? Option.toArray(details).map(({ codingPrompt }) => codingPrompt) : []),
    agentInstructionsFor(workspace),
    ...(Option.isSome(workspace) ? [SANDBOX_INSTRUCTIONS] : []),
    SCRIPT_INSTRUCTIONS,
    PRECEDENCE_INSTRUCTIONS,
    ...(Option.exists(details, ({ canDelegate }) => canDelegate)
      ? [DELEGATION_INSTRUCTIONS, SUBAGENT_INSTRUCTIONS]
      : []),
  ].join("\n\n");
