import { query } from "@anthropic-ai/claude-agent-sdk";
import type { AgentGeneration } from "@starlight/core";
import { isEffort } from "./models.ts";

export const generate = async (
  executable: string,
  workingDirectory: string,
  { model, effort, instructions, prompt, schema }: AgentGeneration,
  signal: AbortSignal,
) => {
  const abortController = new AbortController();
  const abort = () => abortController.abort();
  signal.addEventListener("abort", abort);
  if (signal.aborted) abort();
  try {
    const messages = query({
      prompt,
      options: {
        abortController,
        pathToClaudeCodeExecutable: executable,
        cwd: workingDirectory,
        tools: [],
        permissionMode: "dontAsk",
        systemPrompt: instructions,
        settingSources: [],
        settings: { autoMemoryEnabled: false },
        strictMcpConfig: true,
        persistSession: false,
        model,
        ...(effort !== null && isEffort(effort) ? { effort } : { thinking: { type: "disabled" } }),
        outputFormat: { type: "json_schema", schema },
      },
    });
    for await (const message of messages) {
      if (message.type !== "result") continue;
      if (message.subtype !== "success") throw new Error(message.errors.join("\n") || message.subtype);
      if (message.is_error) throw new Error(message.result);
      return message.structured_output;
    }
    throw new Error("Claude Code stopped before replying.");
  } finally {
    signal.removeEventListener("abort", abort);
  }
};
