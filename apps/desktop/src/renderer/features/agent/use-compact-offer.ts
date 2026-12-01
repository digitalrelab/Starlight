import type { ContextSize } from "@starlight/client";
import { createStore, useStore } from "@starlight/store";
import { windowFocus } from "@starlight/ui";
import { useEffect, useState } from "react";
import { defineFamily } from "#renderer/lib/define-family.ts";
import { HOUR_MS } from "#renderer/lib/format.ts";

const MIN_TOKENS = 200_000;
const MIN_SHARE_OF_LIMIT = 0.5;
const LONG_BREAK_MS = HOUR_MS;

const isBig = ({ tokens, limit = Infinity }: ContextSize) =>
  tokens >= Math.min(MIN_TOKENS, limit * MIN_SHARE_OF_LIMIT);

const lastDismissal = defineFamily(() => createStore(0));

const useReturnedAt = () => {
  const [returnedAt, setReturnedAt] = useState(Date.now);
  useEffect(
    () =>
      windowFocus.subscribe(() => {
        if (windowFocus.get()) setReturnedAt(Date.now());
      }),
    [],
  );
  return returnedAt;
};

export const useCompactOffer = (chatId: string, context: ContextSize | null) => {
  const returnedAt = useReturnedAt();
  const dismissal = lastDismissal(chatId);
  const dismissedAt = useStore(dismissal);
  const isDue =
    context !== null &&
    isBig(context) &&
    returnedAt - Math.max(context.measuredAt, dismissedAt) >= LONG_BREAK_MS;
  return {
    offer: isDue ? ({ kind: "compact", contextTokens: context.tokens } as const) : null,
    dismiss: () => dismissal.set(Date.now()),
  };
};
