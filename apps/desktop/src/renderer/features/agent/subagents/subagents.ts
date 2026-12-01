import type { MessagePart, SubagentPart, ToolPart } from "@starlight/client";

export interface Subagent extends SubagentPart {
  readonly steps: ReadonlyArray<ToolPart>;
}

export type SubagentId = Subagent["id"];

export type NestedPart = Exclude<MessagePart, SubagentPart> | Subagent;

export const isSubagent = (part: NestedPart): part is Subagent => part._tag === "Subagent";

export const isSubagentActivity = (part: MessagePart) =>
  part._tag === "Subagent" || (part._tag === "Tool" && part.startedBy !== undefined);

export const nestSteps = (parts: ReadonlyArray<MessagePart>): ReadonlyArray<NestedPart> => {
  const stepsById = new Map<SubagentId, Array<ToolPart>>();
  for (const part of parts) if (part._tag === "Subagent") stepsById.set(part.id, []);
  return parts.flatMap((part): ReadonlyArray<NestedPart> => {
    if (part._tag === "Subagent") return [{ ...part, steps: stepsById.get(part.id) ?? [] }];
    if (part._tag !== "Tool" || part.startedBy === undefined) return [part];
    const steps = stepsById.get(part.startedBy);
    steps?.push(part);
    return steps ? [] : [part];
  });
};
