import type { McpJob } from "@starlight/core";

export type CallTool = (name: string, input: Readonly<Record<string, unknown>>) => Promise<unknown>;

export type JobCheck =
  | { readonly _tag: "Running" }
  | { readonly _tag: "Done"; readonly url: string }
  | { readonly _tag: "Failed"; readonly message: string };

export interface Jobs {
  readonly started: (structured: unknown) => ReadonlyArray<McpJob>;
  readonly check: (call: CallTool, job: McpJob) => Promise<JobCheck>;
}
