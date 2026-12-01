import type { ChatId } from "@starlight/contracts";
import { Effect } from "effect";

interface Period {
  readonly since: number;
  readonly until: number;
}

export const makeRewoundPeriods = () => {
  const periods = new Map<ChatId, ReadonlyArray<Period>>();
  return {
    add: (chatId: ChatId, period: Period) =>
      void periods.set(chatId, [...(periods.get(chatId) ?? []), period]),
    includes: (chatId: ChatId, time: number) =>
      periods.get(chatId)?.some(({ since, until }) => since <= time && time <= until) ?? false,
    unlessRewound: <E, R>(chatId: ChatId, effect: Effect.Effect<void, E, R>) => {
      const before = periods.get(chatId);
      return Effect.suspend(() => (periods.get(chatId) === before ? effect : Effect.void));
    },
    reset: (chatId: ChatId) => void periods.delete(chatId),
  };
};
