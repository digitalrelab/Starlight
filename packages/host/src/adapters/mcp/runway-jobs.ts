import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import { GeneratedMediaKind } from "@starlight/contracts";
import { Schema } from "effect";
import * as z from "zod/v4";
import type { JobCheck, Jobs } from "./jobs.ts";

const Pending = z.object({
  kind: z.enum(["task_pending", "task_batch_pending"]),
  taskId: z.string().optional(),
  taskIds: z.array(z.string()).optional(),
  outputKind: z.string(),
});

const Task = z.object({
  kind: z.string(),
  url: z.string().optional(),
  error: z.string().optional(),
  errorInfo: z.object({ userMessage: z.string().optional() }).optional(),
});

const isMediaKind = Schema.is(GeneratedMediaKind);

const RATIONALE = "Starlight shows the finished result in the user's chat.";

const checkOf = (raw: unknown): JobCheck => {
  const task = Task.safeParse(CallToolResultSchema.safeParse(raw).data?.structuredContent);
  if (!task.success) return { _tag: "Failed", message: "Runway sent a result Starlight doesn’t understand" };
  const { kind, url, error, errorInfo } = task.data;
  if (kind === "task_pending") return { _tag: "Running" };
  if (isMediaKind(kind) && url !== undefined) return { _tag: "Done", url };
  return { _tag: "Failed", message: errorInfo?.userMessage ?? error ?? "Runway couldn’t finish it" };
};

export const runwayJobs: Jobs = {
  started: (structured) => {
    const pending = Pending.safeParse(structured);
    if (!pending.success) return [];
    const { taskId, taskIds = [], outputKind } = pending.data;
    if (!isMediaKind(outputKind)) return [];
    return [...(taskId === undefined ? [] : [taskId]), ...taskIds].map((task) => ({
      task,
      kind: outputKind,
    }));
  },
  check: async (call, { task }) => checkOf(await call("get_task", { id: task, rationale: RATIONALE })),
};
