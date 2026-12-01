import { SubagentId } from "@starlight/contracts";
import { Schema } from "effect";

const NESTED = "Subagents can't start other subagents. Do this work yourself.";

const DETACHED =
  "Subagents must share this folder and finish before you continue. Leave out isolation and run_in_background.";

const isAttached = Schema.is(
  Schema.Struct({
    isolation: Schema.optionalKey(Schema.Never),
    run_in_background: Schema.optionalKey(Schema.Literal(false)),
  }),
);

export const startedBy = (id: string | undefined) =>
  id === undefined ? {} : { startedBy: SubagentId.make(id) };

export const refusalOf = (input: unknown, requesterId: string | undefined) => {
  if (requesterId !== undefined) return NESTED;
  return isAttached(input) ? undefined : DETACHED;
};
