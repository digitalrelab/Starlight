import type { MessagePart } from "@starlight/client";
import type { ToolStep } from "#renderer/features/agent/step.ts";

type SubagentPart = Extract<MessagePart, { readonly _tag: "Subagent" }>;

export interface Subagent extends SubagentPart {
  readonly steps: ReadonlyArray<ToolStep>;
}

export type SubagentId = Subagent["id"];

export type NestedPart = Exclude<MessagePart, SubagentPart> | Subagent;

export const isSubagent = (part: NestedPart): part is Subagent => part._tag === "Subagent";

export const isWorking = (part: MessagePart) => part._tag === "Subagent" && part.status === "running";

export const isSubagentActivity = (part: MessagePart) =>
  part._tag === "Subagent" || (part._tag === "Tool" && part.startedBy !== undefined);

export const nestSteps = (parts: ReadonlyArray<MessagePart>): ReadonlyArray<NestedPart> => {
  const stepsById = new Map<SubagentId, Array<ToolStep>>();
  for (const part of parts) if (part._tag === "Subagent") stepsById.set(part.id, []);
  return parts.flatMap((part): ReadonlyArray<NestedPart> => {
    if (part._tag === "Subagent") return [{ ...part, steps: stepsById.get(part.id) ?? [] }];
    if (part._tag !== "Tool" || part.startedBy === undefined) return [part];
    const steps = stepsById.get(part.startedBy);
    steps?.push(part);
    return steps ? [] : [part];
  });
};
