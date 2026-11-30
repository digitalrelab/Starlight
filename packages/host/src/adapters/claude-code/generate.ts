import { query } from "@anthropic-ai/claude-agent-sdk";
import type { AgentProviderDriver } from "@starlight/core";
import { Effect } from "effect";
import { asError } from "#adapters/error.ts";
import { isEffort } from "./models.ts";
import { failureOf, STOPPED } from "./result.ts";

export const makeGenerate =
  (requireExecutable: () => Promise<string>, workingDirectory: string): AgentProviderDriver["generate"] =>
  ({ model, effort, instructions, prompt, schema }) =>
    Effect.tryPromise({
      try: async (signal) => {
        const executable = await requireExecutable();
        signal.throwIfAborted();
        const abortController = new AbortController();
        signal.addEventListener("abort", () => abortController.abort());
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
          if (message.subtype === "success" && !message.is_error) return message.structured_output;
          throw new Error(failureOf(message));
        }
        throw new Error(STOPPED);
      },
      catch: asError,
    });
