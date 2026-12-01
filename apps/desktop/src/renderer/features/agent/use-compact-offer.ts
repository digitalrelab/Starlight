import type { ContextSize } from "@starlight/client";
import { createStore, useStore } from "@starlight/store";
import { windowFocus } from "@starlight/ui";
import { useEffect, useState } from "react";
import { defineFamily } from "#renderer/lib/define-family.ts";
import { HOUR_MS } from "#renderer/lib/format.ts";
import type { ChatOffer } from "./chat-tray.tsx";

const MIN_TOKENS = 200_000;
const LONG_BREAK_MS = HOUR_MS;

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
    context.tokens >= MIN_TOKENS &&
    returnedAt - Math.max(context.measuredAt, dismissedAt) >= LONG_BREAK_MS;
  const offer: ChatOffer | null = isDue ? { kind: "compact", contextTokens: context.tokens } : null;
  return {
    offer,
    dismiss: () => dismissal.set(Date.now()),
  };
};
