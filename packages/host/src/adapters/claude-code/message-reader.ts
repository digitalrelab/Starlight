import type { Query } from "@anthropic-ai/claude-agent-sdk";

export const makeMessageReader = (query: Query) => {
  const ahead: Array<ReturnType<Query["next"]>> = [];
  let readsAhead = false;
  return {
    next: () => {
      readsAhead = false;
      return ahead.shift() ?? query.next();
    },
    suggestion: async () => {
      readsAhead = true;
      while (readsAhead) {
        const reading = query.next();
        ahead.push(reading);
        const { value, done } = await reading;
        if (done) return undefined;
        if (value.type === "prompt_suggestion") return value.suggestion;
      }
      return undefined;
    },
  };
};
