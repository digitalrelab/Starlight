import type { ContextSize } from "@starlight/contracts";
import type { AgentTurnEvent } from "@starlight/core";
import type { Notification } from "./protocol.ts";

export const trackContext = (context: ContextSize | null, offer: (event: AgentTurnEvent) => void) => {
  let latest = context?.tokens ?? 0;
  let before: number | undefined;

  return ({ method, params }: Notification) => {
    if (method === "thread/tokenUsage/updated") {
      const { last, modelContextWindow: limit } = params.tokenUsage;
      latest = last.totalTokens;
      if (before !== undefined) return;
      offer({ _tag: "ContextMeasured", tokens: latest, ...(limit === null ? {} : { limit }) });
    } else if (method === "item/started" && params.item.type === "contextCompaction") {
      before = latest;
      offer({ _tag: "Compaction", status: "running" });
    } else if (method === "item/completed" && params.item.type === "contextCompaction") {
      offer({ _tag: "Compaction", status: "done" });
      if (before !== undefined && latest < before) {
        offer({ _tag: "CompactionMeasured", tokens: { before, after: latest } });
      }
      before = undefined;
    }
  };
};
