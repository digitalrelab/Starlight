import type { ContextSize } from "@starlight/contracts";
import type { AgentTurnEvent } from "@starlight/core";
import type { Notification } from "./protocol.ts";

export const trackContext = (context: ContextSize | null, offer: (event: AgentTurnEvent) => void) => {
  let before = context?.tokens;
  let after: number | undefined;
  let compacting = false;

  return ({ method, params }: Notification) => {
    if (method === "thread/tokenUsage/updated") {
      const { last, modelContextWindow: limit } = params.tokenUsage;
      const tokens = last.totalTokens;
      if (compacting) {
        after = tokens;
        return;
      }
      before = tokens;
      return offer({ _tag: "ContextMeasured", tokens, ...(limit === null ? {} : { limit }) });
    }
    if (method === "item/started" && params.item.type === "contextCompaction") {
      compacting = true;
      return offer({ _tag: "Compaction", status: "running" });
    }
    if (method !== "item/completed" || params.item.type !== "contextCompaction") return;
    offer({ _tag: "Compaction", status: "done" });
    if (before !== undefined && after !== undefined && after < before) {
      offer({ _tag: "CompactionMeasured", tokens: { before, after } });
    }
    before = after;
    after = undefined;
    compacting = false;
  };
};
