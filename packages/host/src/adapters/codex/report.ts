import { type AgentTurnEvent, AgentTurnFailed } from "@starlight/core";
import { Cause, Queue } from "effect";

export const reportTo = (queue: Queue.Queue<AgentTurnEvent, AgentTurnFailed | Cause.Done>) => ({
  offer: (event: AgentTurnEvent) => Queue.offerUnsafe(queue, event),
  fail: (message: string, contextFull = false) =>
    Queue.failCauseUnsafe(queue, Cause.fail(new AgentTurnFailed({ message, contextFull }))),
});
