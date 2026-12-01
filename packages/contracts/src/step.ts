import { Schema } from "effect";
import { SubagentId } from "./ids.ts";

export const StartedStep = Schema.Struct({
  id: Schema.String,
  startedBy: Schema.optionalKey(SubagentId),
});
export type StartedStep = typeof StartedStep.Type;
